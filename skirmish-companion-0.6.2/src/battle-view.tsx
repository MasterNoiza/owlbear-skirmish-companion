import { Terrain } from "./terrain-view.tsx"
import { Dice } from "./dice-view.tsx"
import { rollKeys } from "./dice.ts"
import { Controls, Overview } from "./field-view.tsx"
import { freshState } from "./field.ts"
import { activationKey } from "./activation.ts"
import { Activation } from "./activation-view.tsx"
import { Requests } from "./request-view.tsx"
import { purge } from "./requests.ts"
import OBR, { type Item } from "@owlbear-rodeo/sdk"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { Check, Plus, X, BookOpen } from "lucide-preact"
import { check, type Published } from "./armoury.ts"
import {
  battleKey,
  fieldReport,
  liveTokens,
  newForce,
  phases,
  readBattle,
  type Battle,
  type Force,
  type Live,
} from "./battle.ts"
import { bookFrom } from "./catalog.ts"
import { ask } from "./dialog.ts"
import { Select } from "./loadout.tsx"
import { markerIcons } from "./markerIcons.ts"
import { key, ns, read, type State } from "./model.ts"
import { useWindowState, WindowTitle } from "./move.tsx"
import { windowId } from "./owl.ts"
import { useMode } from "./sheet.tsx"
import { scenePlans, type Shared } from "./sync.ts"
import { openWindow, viewport } from "./windows.ts"

function cleanup(data: Record<string, unknown>) {
  return { ...purge(data), ...Object.fromEntries(rollKeys(data).map((k) => [k, null])) }
}
type Scene = { data: Record<string, unknown>; battle: Battle; bands: Shared[]; book: Published }
type Draft = {
  revision: string
  faction: string
  force?: Force
  bandRevision?: string
  bookRevision: string
}
const close = () => void OBR.popover.close(ns + "/battle")
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Cannot update the battle. Check scene permissions."
function faction(book: Published, entry: Shared) {
  return book.catalog.units.find((u) => u.list === entry.plan.list)?.faction || entry.plan.list
}
function bandName(book: Published, entry: Shared) {
  const u = book.catalog.units.find((t) => t.list === entry.plan.list)
  return [entry.plan.name, u?.variant || u?.faction || entry.plan.list].join(" · ")
}
type Report = ReturnType<typeof fieldReport>
function Costs({ report: r, campaign }: { report: Report; campaign: boolean }) {
  const format = (n: number, cap: number | null) => n + (cap === null ? "" : " / " + cap)
  return (
    <>
      <div class="battle-cost">
        <span>{format(r.force.ducats, r.limits.ducats)} D</span>
        <span>{format(r.force.glory, campaign ? null : r.limits.glory)} G</span>
        <span>Field Strength {format(r.fielded, r.limits.fieldStrength)}</span>
      </div>
      {r.warnings.map((w) => (
        <p class="warning">{w}</p>
      ))}
    </>
  )
}

function Setup({
  scene,
  draft,
  set,
  save,
}: {
  scene: Scene
  draft: Draft
  set: (d?: Draft) => void
  save: (force: Force) => void
}) {
  const { bands, book, battle } = scene
  const force = draft.force
  const editing = battle.forces.some((f) => f.band === force?.band)
  const available = bands.filter((b) =>
    editing ? b.plan.id === force?.band : !battle.forces.some((f) => f.band === b.plan.id),
  )
  const factions = [...new Set(available.map((b) => faction(book, b)))]
  const matching = (name: string) => available.filter((b) => faction(book, b) === name)
  function pick(name: string, b?: Shared) {
    set({
      ...draft,
      faction: name,
      force: b ? newForce(b.plan) : undefined,
      bandRevision: b?.revision,
    })
  }
  const band = available.find((b) => b.plan.id === force?.band)
  const stale =
    draft.revision !== battle.revision ||
    draft.bookRevision !== book.revision ||
    band?.revision !== draft.bandRevision
  const p = band?.plan
  const r = useMemo(() => p && force && fieldReport(book, p, force), [book, p, force])
  function patch(changes: Partial<Force>) {
    if (force) set({ ...draft, force: { ...force, ...changes } })
  }
  return (
    <>
      <div class="battle-line">
        <h3>{editing ? "Edit force" : "Add warband"}</h3>
        <button onClick={() => set()}>Cancel</button>
      </div>
      {stale ? (
        <p role="alert">Scene changed. Cancel and reopen this selection.</p>
      ) : (
        <>
          {!editing && (
            <>
              <Select
                label="Pick faction"
                choices={[["", "Choose faction"], ...factions.map((n) => [n, n])]}
                value={draft.faction}
                set={(name) =>
                  pick(name, matching(name).length === 1 ? matching(name)[0] : undefined)
                }
              />
              {draft.faction && (
                <Select
                  label="Warband"
                  choices={[
                    ["", "Choose warband"],
                    ...matching(draft.faction).map((b, i) => [
                      b.plan.id,
                      i + 1 + " · " + bandName(book, b),
                    ]),
                  ]}
                  value={p?.id ?? ""}
                  set={(id) =>
                    pick(
                      draft.faction,
                      available.find((b) => b.plan.id === id),
                    )
                  }
                />
              )}
            </>
          )}
          {p && force && r && (
            <>
              <h2>{p.name}</h2>
              <details class="battle-budget">
                <summary>
                  Battle limits{p.specialistForce ? " · Specialist Force −200 D / +11 G" : ""}
                </summary>
                <p>
                  Blank means unlimited.
                  {p.specialistForce ? " Enter values before adjustment." : ""}
                  {p.campaign ? " Campaign Glory is a resource." : ""}
                </p>
                {(["ducats", "glory", "fieldStrength"] as const).map((k, i) =>
                  k === "glory" && p.campaign ? null : (
                    <label>
                      {["Threshold (D)", "Glory limit", "Field Strength"][i]}
                      <input
                        type="number"
                        step={1}
                        min={0}
                        value={force[k] ?? ""}
                        placeholder="Optional"
                        onInput={(e) =>
                          patch({
                            [k]:
                              e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber,
                          })
                        }
                      />
                    </label>
                  ),
                )}
              </details>
              <div class="battle-line">
                <h3>Select units</h3>
                <button onClick={() => patch({ members: p.members.map((m) => m.id) })}>All</button>
                <button onClick={() => patch({ members: [] })}>None</button>
              </div>
              <Costs report={r} campaign={p.campaign} />
              {r.rows.map(({ m, result }, i) => {
                const pair = r.teams.partners.get(m.id)
                return (
                  <label class="battle-model" key={m.id}>
                    <input
                      type="checkbox"
                      checked={m.fielded}
                      aria-label={"Select " + m.name}
                      onChange={() =>
                        patch({
                          members: r.rows
                            .filter((row) => (row.m.id === m.id ? !m.fielded : row.m.fielded))
                            .map((row) => row.m.id),
                        })
                      }
                    />
                    <span>
                      <b>
                        {i + 1} · {m.name}
                      </b>
                      <span>
                        {result?.profile.unit ?? "Check loadout"}
                        {pair ? " · Fireteam " + pair.number : ""}
                      </span>
                    </span>
                    {result && (
                      <span>
                        {result.cost.ducats + (pair?.fee ?? 0)} D · {result.cost.glory} G
                      </span>
                    )}
                  </label>
                )
              })}
              <button
                class="primary expand"
                disabled={!r.selected.length}
                onClick={() => save({ ...force, members: r.selected.map((row) => row.m.id) })}
              >
                <Check />
                {editing ? "Save selection" : "Add to battle"}
              </button>
            </>
          )}
        </>
      )}
    </>
  )
}

function Status({ state: s }: { state: State }) {
  return (
    <div class="battle-state">
      <span>{s.condition}</span>
      <span title="Blood">
        <markerIcons.blood />
        {s.blood}
      </span>
      <span title="Blessing">
        <markerIcons.blessing />
        {s.blessing}
      </span>
      {s.tracking && (
        <span title="Infection">
          <markerIcons.infection />
          {s.infection}
        </span>
      )}
      {!!s.sin && (
        <span title="Sin">
          <markerIcons.sin />
          {s.sin}
        </span>
      )}
      {s.activated && <b>✓ Activated</b>}
    </div>
  )
}

export function BattleManager() {
  const { mobile, picker } = useMode()
  const [terrain, viewTerrain] = useWindowState("terrain-tab", false)
  const [visited, visit] = useWindowState("terrain-visited", false)
  const [scene, setScene] = useState<Scene>()
  const [items, setItems] = useState<Item[]>([])
  const [gm, role] = useState(false)
  const [busy, working] = useState(false)
  const [problem, fail] = useState("")
  const [draft, set] = useWindowState<Draft | undefined>("selection", undefined)
  const stopped = useRef(false)
  useEffect(() => {
    let seq = 0,
      itemsChanged = false
    const load = async (data: Record<string, unknown>) => {
      const n = ++seq
      try {
        const battle = readBattle(data[battleKey]),
          bands = scenePlans(data),
          book = await bookFrom(data)
        if (n === seq && !stopped.current)
          setScene((previous) =>
            previous &&
            previous.book === book &&
            previous.battle.revision === battle.revision &&
            previous.bands.length === bands.length &&
            bands.every(
              (b, i) =>
                previous.bands[i].plan.id === b.plan.id &&
                previous.bands[i].revision === b.revision,
            )
              ? { ...previous, data }
              : { data, battle, bands, book },
          )
      } catch (e) {
        if (n === seq) {
          setScene(undefined)
          fail(message(e))
        }
      }
    }
    const stop = () => {
      stopped.current = true
      seq++
      setScene(undefined)
      setItems([])
      close()
    }
    const off = [
      OBR.scene.onReadyChange(stop),
      OBR.player.onChange((p) => role(p.role === "GM")),
      OBR.scene.onMetadataChange((data) => void load(data)),
      OBR.scene.items.onChange((next) => {
        itemsChanged = true
        setItems(next)
      }),
    ]
    async function init() {
      const [ready, r, data, all] = await Promise.all([
        OBR.scene.isReady(),
        OBR.player.getRole(),
        OBR.scene.getMetadata(),
        OBR.scene.items.getItems(),
      ])
      if (stopped.current) return
      check(ready, "Open a scene first.")
      role(r === "GM")
      if (!itemsChanged) setItems(all)
      if (!seq) await load(data)
    }
    void init().catch((e) => fail(message(e)))
    return () => {
      stopped.current = true
      seq++
      off.forEach((f) => f())
    }
  }, [])
  const groups = useMemo(() => liveTokens(items, gm), [items, gm])
  const reports = useMemo(
    () =>
      scene?.battle.forces.map((f) => {
        const band = scene.bands.find((b) => b.plan.id === f.band)
        return { f, band, r: band && fieldReport(scene.book, band.plan, f) }
      }) ?? [],
    [scene?.book, scene?.bands, scene?.battle],
  )
  const battle = scene?.battle
  const action = async (fn: () => Promise<void>) => {
    if (busy) return
    working(true)
    fail("")
    try {
      await fn()
    } catch (e) {
      fail(message(e))
    } finally {
      working(false)
    }
  }
  async function current() {
    const [ready, r, data] = await Promise.all([
      OBR.scene.isReady(),
      OBR.player.getRole(),
      OBR.scene.getMetadata(),
    ])
    check(!stopped.current && ready && r === "GM", "Only the GM can change this battle.")
    check(
      readBattle(data[battleKey]).revision === battle?.revision,
      "Battle changed. Review it and retry.",
    )
    return data
  }
  const save = (patch: Partial<Battle>, confirm?: string) =>
    action(async () => {
      if (!scene || !battle || (confirm && !(await ask(confirm)))) return
      const data = await current()
      if (draft?.force) {
        const entry = scenePlans(data).find((b) => b.plan.id === draft.force!.band)
        check(
          entry &&
            entry.revision === draft.bandRevision &&
            draft.revision === battle.revision &&
            (await bookFrom(data)).revision === draft.bookRevision,
          "Scene changed. Reopen this selection.",
        )
      }
      const b = {
        ...battle,
        ...patch,
        session: battle.session ?? crypto.randomUUID(),
        epoch: !battle.epoch || patch.turn !== undefined ? crypto.randomUUID() : battle.epoch,
        revision: crypto.randomUUID(),
      }
      const next = b.forces.length ? readBattle(b) : null
      check(!stopped.current, "Scene changed.")
      await OBR.scene.setMetadata({ [battleKey]: next, ...(next ? {} : cleanup(data)) })
      const result = await OBR.scene.getMetadata()
      const after = readBattle(result[battleKey])
      if (!next && !after.session && Object.keys(cleanup(result)).length) {
        await OBR.scene.setMetadata(cleanup(result))
        check(
          !Object.keys(cleanup(await OBR.scene.getMetadata())).length,
          "Battle closed but log deletion could not be confirmed.",
        )
      }
      check(after.revision === (next?.revision ?? ""), "Battle update could not be confirmed.")
      setScene((s) => (s && s.battle.revision === battle.revision ? { ...s, battle: after } : s))
      set(undefined)
    })
  const live = (f: Force, m: { id: string; template: string }) => {
    const token = groups.get(f.band)?.get(m.id)
    return token?.template === m.template ? token : undefined
  }
  const participants = reports.flatMap(
    ({ f, r }) =>
      r?.selected.flatMap(({ m }) => {
        const token = live(f, m)
        return token ? [{ token, band: f.band, member: m.id }] : []
      }) ?? [],
  )
  const activated = participants.filter((a) => a.token.state.activated)
  const reset = (all = false) =>
    action(async () => {
      const targets = all ? participants : activated
      if (
        !(await ask(
          all
            ? "Reset " +
                targets.length +
                " linked participants for a new battle? Clears markers, ongoing actions, Activated, conditions, elevation and battle uses. Check for unlinked models separately. Keeps tracking, loadouts, turn, Shaken, rolls and requests."
            : "Clear Activated on " +
                activated.length +
                " linked participants? Markers, battle uses and conditions stay unchanged.",
        ))
      )
        return
      const data = await current()
      const bands = scenePlans(data)
      check(
        reports.every(
          ({ f, band }) => bands.find((b) => b.plan.id === f.band)?.revision === band?.revision,
        ),
        "Roster changed. Review the participants.",
      )
      const refreshed = liveTokens(await OBR.scene.items.getItems(), true)
      check(
        targets.every((a) => refreshed.get(a.band)?.get(a.member)?.id === a.token.id),
        "Token links changed.",
      )
      const ids = targets.map((a) => a.token.id)
      await OBR.scene.items.updateItems(ids, (drafts) => {
        check(!stopped.current && drafts.length === ids.length, "A token is unavailable.")
        for (const item of drafts) {
          const entry = targets.find((a) => a.token.id === item.id)!
          const unit = read(item.metadata[key])
          const match = liveTokens([item], true).get(entry.band)?.get(entry.member)
          check(unit && match?.template === entry.token.template, "Token assignment changed.")
          if (all) {
            check(
              JSON.stringify(unit.state) === JSON.stringify(entry.token.state) &&
                JSON.stringify(item.metadata[activationKey] ?? null) ===
                  JSON.stringify(entry.token.run ?? null),
              "Token changed. Review before resetting.",
            )
            item.metadata[activationKey] = null
          }
          item.metadata[key] = {
            ...unit,
            state: all ? freshState(unit.state) : { ...unit.state, activated: false },
          }
        }
      })
      const after = await OBR.scene.items.getItems(ids)
      check(
        after.length === ids.length &&
          after.every((i) => {
            const state = read(i.metadata[key])?.state
            return (
              state?.activated === false &&
              (!all ||
                (!i.metadata[activationKey] &&
                  JSON.stringify(state) === JSON.stringify(freshState(state))))
            )
          }),
        "Reset incomplete. Check the linked tokens.",
      )
    })
  const card = (token: Live) =>
    action(async () => {
      const url = new URL("index.html", location.href)
      url.searchParams.set("token", token.id)
      url.searchParams.set("view", "read")
      const screen = await viewport()
      await OBR.popover.close(windowId).catch(() => {})
      await openWindow(url, screen)
    })
  const choices = [
    ["", "Unassigned"],
    ...reports.map(({ f, band }, i) => [
      f.band,
      i + 1 + " · " + (band?.plan.name ?? "Unavailable"),
    ]),
  ]
  const start = (f?: Force, band?: Shared) => {
    fail("")
    set({
      revision: battle!.revision,
      faction: band ? faction(scene!.book, band) : "",
      force: f,
      bandRevision: band?.revision,
      bookRevision: scene!.book.revision,
    })
  }
  const playing = !!reports.length
  return (
    <div class={"sheet battle " + (mobile ? "mobile" : "")}>
      <header>
        <WindowTitle busy={busy}>Battle</WindowTitle>
        {picker}
        <button class="close" aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      <div class="battle-tabs">
        <button aria-pressed={!terrain} onClick={() => viewTerrain(false)}>
          Battle
        </button>
        <button
          aria-pressed={terrain}
          onClick={() => {
            visit(true)
            viewTerrain(true)
          }}
        >
          Terrain
        </button>
      </div>
      {(terrain || visited) && (
        <div class={terrain ? "paper kit" : "kit"} hidden={!terrain}>
          {scene ? (
            <Terrain data={scene.data} items={items} gm={gm} />
          ) : (
            <p>{problem || "Loading terrain…"}</p>
          )}
        </div>
      )}
      <div class="paper kit" hidden={terrain}>
        {problem && <p role="alert">{problem}</p>}
        {!scene && !problem && <p>Loading battle…</p>}
        {scene && battle && (
          <fieldset disabled={busy}>
            {playing && battle.session && (
              <Requests
                key={battle.session + ":" + gm}
                session={battle.session}
                data={scene.data}
                models={reports.flatMap(
                  ({ band, r }) =>
                    r?.selected.map(
                      ({ m }, i) => band!.plan.name + " · " + (i + 1) + " · " + m.name,
                    ) ?? [],
                )}
              />
            )}
            {playing &&
              !battle.session &&
              (gm ? (
                <button onClick={() => save({})}>Enable activations and requests</button>
              ) : (
                <p>Ask the GM to enable activations and requests.</p>
              ))}
            {!draft && (
              <Dice key={battle.session ?? "practice"} battle={battle} data={scene.data} />
            )}
            {gm && draft ? (
              <Setup
                scene={scene}
                draft={draft}
                set={set}
                save={(force) =>
                  save({
                    forces: battle.forces.some((f) => f.band === force.band)
                      ? battle.forces.map((f) => (f.band === force.band ? force : f))
                      : [...battle.forces, force],
                  })
                }
              />
            ) : (
              <>
                {!playing && (
                  <>
                    <h2>Battle Manager</h2>
                    <p>
                      {gm
                        ? "Choose the warbands and models taking part in this scene."
                        : "Waiting for the GM to select warbands."}
                    </p>
                  </>
                )}
                {playing && (
                  <>
                    <div class="battle-line">
                      <h2>Turn {battle.turn}</h2>
                      {gm && (
                        <>
                          <button
                            title="Previous turn"
                            aria-label="Previous turn"
                            disabled={battle.turn === 1}
                            onClick={() => save({ turn: battle.turn - 1 })}
                          >
                            −
                          </button>
                          <button
                            onClick={() =>
                              save(
                                {
                                  turn: battle.turn + 1,
                                  phase: "Initiative",
                                  initiative: "",
                                  active: "",
                                },
                                "Advance to the next turn and clear in-progress actions, initiative and active side? Activated stays unchanged until Reset activated.",
                              )
                            }
                          >
                            Next turn
                          </button>
                        </>
                      )}
                    </div>
                    <div class="battle-phases">
                      {phases.map((phase) => (
                        <button
                          disabled={!gm}
                          aria-pressed={phase === battle.phase}
                          onClick={() => save({ phase })}
                        >
                          {phase}
                        </button>
                      ))}
                    </div>
                    <fieldset disabled={!gm} class="battle-sides">
                      {(["initiative", "active"] as const).map((k) => (
                        <Select
                          label={k === "active" ? "Active warband" : "Initiative"}
                          value={battle[k]}
                          choices={choices}
                          set={(id) => save({ [k]: id })}
                        />
                      ))}
                    </fieldset>
                    {gm && (
                      <button disabled={!activated.length} onClick={() => reset()}>
                        Reset activated ({activated.length})
                      </button>
                    )}
                  </>
                )}
                {reports.map(({ band, r, f }, i) => {
                  const count = r?.selected.filter(({ m }) => live(f, m)?.state.activated).length
                  const linked = r?.selected.filter(({ m }) => live(f, m)).length
                  return (
                    <section
                      class={"battle-band " + (battle.active === f.band ? "current" : "")}
                      key={f.band}
                    >
                      <small>
                        {i + 1} · {band ? faction(scene.book, band) : "Warband unavailable"}
                        {battle.initiative === f.band ? " · Initiative" : ""}
                        {battle.active === f.band ? " · Active" : ""}
                      </small>
                      <div class="battle-line">
                        <h2>{band?.plan.name ?? "No longer shared"}</h2>
                        <label>
                          <input
                            disabled={!gm}
                            type="checkbox"
                            checked={f.shaken}
                            onChange={() =>
                              save({
                                forces: battle.forces.map((other) =>
                                  other === f ? { ...f, shaken: !f.shaken } : other,
                                ),
                              })
                            }
                          />{" "}
                          Shaken
                        </label>
                      </div>
                      {band && r && (
                        <>
                          <Costs report={r} campaign={band.plan.campaign} />
                          <Overview
                            battle={battle}
                            f={f}
                            band={band}
                            r={r}
                            faction={faction(scene.book, band)}
                            live={live}
                            adjust={
                              gm
                                ? (counts) =>
                                    save({
                                      forces: battle.forces.map((side) =>
                                        side === f ? { ...f, counts } : side,
                                      ),
                                    })
                                : undefined
                            }
                          />
                          <div class="battle-progress">
                            <b>
                              {count} / {linked} activated
                            </b>
                            <span>
                              {linked} of {f.members.length} linked
                            </span>
                          </div>
                          {r.selected.map(({ m, result }) => {
                            const token = live(f, m),
                              team = r.teams.partners.get(m.id)
                            const pair = team && r.teams.pairs[team.number - 1]
                            const other =
                              pair &&
                              r.selected.find(
                                (row) => row.m.id === (pair.a.id === m.id ? pair.b.id : pair.a.id),
                              )?.m
                            const partner = other && live(f, other)
                            const bond = band.plan.bonds?.find(
                              (b) => b.construct === m.id || b.alchemist === m.id,
                            )
                            const mate =
                              bond &&
                              band.plan.members.find(
                                (v) =>
                                  v.id ===
                                  (bond.construct === m.id ? bond.alchemist : bond.construct),
                              )
                            return (
                              <div class="battle-participant" key={m.id}>
                                <div class="battle-model">
                                  <div>
                                    <b>{m.name}</b>{" "}
                                    {team && (
                                      <small>
                                        Fireteam {team.number}
                                        {other && " · " + other.name}
                                      </small>
                                    )}
                                    <span>{result?.profile.unit ?? "Check loadout"}</span>
                                    {mate ? (
                                      <small>
                                        Bond · {mate.name}
                                        {!f.members.includes(mate.id) && " (not selected)"}
                                      </small>
                                    ) : (
                                      m.template === "wish" && <small>Alchemist missing</small>
                                    )}
                                    {token ? (
                                      <Status state={token.state} />
                                    ) : (
                                      <span>
                                        {gm ? "Check scene token link" : "No visible linked token"}
                                      </span>
                                    )}
                                  </div>
                                  {token && (
                                    <button
                                      aria-label={"Open " + m.name}
                                      title="Open statblock"
                                      onClick={() => card(token)}
                                    >
                                      <BookOpen />
                                    </button>
                                  )}
                                </div>
                                {token && (
                                  <Controls
                                    key={token.id}
                                    battle={battle}
                                    band={band}
                                    actor={{ member: m.id, token }}
                                    execute={action}
                                    stopped={() => stopped.current}
                                  />
                                )}
                                {token && battle.epoch && (
                                  <Activation
                                    battle={battle}
                                    band={band}
                                    actor={{ member: m.id, token }}
                                    partner={
                                      partner && other
                                        ? { member: other.id, token: partner }
                                        : undefined
                                    }
                                    team={team?.number}
                                    concentrated={!!r.teams.byId.get(m.id)?.concentrated}
                                    stopped={() => stopped.current}
                                    execute={action}
                                  />
                                )}
                              </div>
                            )
                          })}
                        </>
                      )}
                      {gm && (
                        <div class="battle-actions">
                          {band && <button onClick={() => start(f, band)}>Edit selection</button>}
                          {reports.length > 1 && (
                            <button
                              onClick={() =>
                                save(
                                  {
                                    forces: battle.forces.filter((o) => o !== f),
                                    active: battle.active === f.band ? "" : battle.active,
                                    initiative:
                                      battle.initiative === f.band ? "" : battle.initiative,
                                  },
                                  "Remove this side from the battle? Keep its roster and tokens.",
                                )
                              }
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </section>
                  )
                })}
                {gm && (
                  <>
                    {!scene.book.revision ? (
                      <p>Publish an armoury first.</p>
                    ) : !scene.bands.length ? (
                      <p>Open Warbands and use Share to scene to make a roster available here.</p>
                    ) : (
                      scene.bands.some((b) => !battle.forces.some((f) => f.band === b.plan.id)) && (
                        <button class="primary expand" onClick={() => start()}>
                          <Plus />
                          Add warband
                        </button>
                      )
                    )}
                    {playing && (
                      <button
                        class="expand"
                        disabled={!participants.length}
                        onClick={() => reset(true)}
                      >
                        Reset participants ({participants.length})
                      </button>
                    )}
                    {playing && (
                      <button
                        class="expand"
                        onClick={() =>
                          save(
                            { forces: [] },
                            "End this battle and delete every roll, private request, reply and log entry? Rosters, links and Activated stay unchanged.",
                          )
                        }
                      >
                        End battle
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </fieldset>
        )}
      </div>
    </div>
  )
}
