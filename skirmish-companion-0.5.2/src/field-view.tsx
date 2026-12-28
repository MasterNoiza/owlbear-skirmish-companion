import { useState } from "preact/hooks"
import OBR from "@owlbear-rodeo/sdk"
import { activationKey, running, type Actor } from "./activation.ts"
import {
  battleKey,
  liveTokens,
  readBattle,
  phases,
  type Battle,
  type Force,
  type Live,
  type fieldReport,
} from "./battle.ts"
import { editField, census, guidance, noAdjustments, type Edit } from "./field.ts"
import { check } from "./loadout-schema.ts"
import { scenePlans, type Shared } from "./sync.ts"
import { conditions, key, read } from "./model.ts"
import { castingNote, separatePowers } from "./goetic.ts"
import { markerIcons } from "./markerIcons.ts"
import { Select } from "./loadout.tsx"

export function Controls({
  battle,
  band,
  actor,
  execute,
  stopped,
}: {
  battle: Battle
  band: Shared
  actor: Actor
  execute: (fn: () => Promise<void>) => Promise<void>
  stopped: () => boolean
}) {
  const { member, token } = actor
  const id = band.plan.id
  const run = running(battle, id, actor)
  const s = token.state
  const [error, fail] = useState("")
  const spells = separatePowers(token.profile).powers.filter((a) => a.Goetic?.startsWith("Spell"))
  const spread =
    run && run.infectedAtStart !== false && run.mode !== "Command" && s.tracking && s.infection > 0
  function edit(change: Edit) {
    void execute(async () => {
      fail("")
      try {
        const [data, items, role] = await Promise.all([
          OBR.scene.getMetadata(),
          OBR.scene.items.getItems(),
          OBR.player.getRole(),
        ])
        const gm = role === "GM"
        const stale = "Battle or model changed. Review before retrying."
        check(
          !stopped() &&
            readBattle(data[battleKey]).revision === battle.revision &&
            scenePlans(data).find((x) => x.plan.id === id)?.revision === band.revision &&
            liveTokens(items, gm).get(id)?.get(member)?.id === token.id,
          stale,
        )
        const next = editField(s, run, change)
        const match = (t: Live | null | undefined, after: boolean) => {
          if (!t || t.id !== token.id || t.template !== token.template) return false
          return (
            JSON.stringify(t.state) === JSON.stringify(after ? next.state : s) &&
            JSON.stringify(running(battle, id, { member, token: t })) ===
              JSON.stringify(after ? next.run : run)
          )
        }
        await OBR.scene.items.updateItems([token.id], (drafts) => {
          const item = drafts[0]
          check(
            !stopped() && item && match(liveTokens(drafts, gm).get(id)?.get(member), false),
            stale,
          )
          const unit = read(item.metadata[key])!
          if (next.run !== run) item.metadata[activationKey] = next.run
          if (!("spell" in change)) item.metadata[key] = { ...unit, state: next.state }
        })
        check(
          match(
            liveTokens(await OBR.scene.items.getItems([token.id]), gm)
              .get(id)
              ?.get(member),
            true,
          ),
          "Change not confirmed. Check token permissions.",
        )
      } catch (e) {
        fail(e instanceof Error ? e.message : "Update denied. Check native token access.")
      }
    })
  }
  return (
    <>
      {spread && (
        <div class="spread">
          {run.spread
            ? "Infection growth recorded"
            : s.infection >= 6
              ? "Infection at limit"
              : "Before actions"}
          {!run.spread && s.infection < 6 && (
            <button onClick={() => edit({ spread: true })}>Spread Infection +1</button>
          )}
        </div>
      )}
      <details class="quick">
        <summary>Markers & condition{spells.length ? " · Spells" : ""}</summary>
        {(["blood", "blessing", "infection", "sin"] as const).map((marker) => {
          const Icon = markerIcons[marker],
            value = s[marker] ?? 0
          const label = marker === "sin" ? "Sin" : marker[0].toUpperCase() + marker.slice(1)
          return (
            <div class={"payment " + marker}>
              <span>
                <Icon />
                {label}
              </span>
              {marker === "infection" && !s.tracking ? (
                <button onClick={() => edit({ tracking: true })}>Enable Infection</button>
              ) : (
                <>
                  <button
                    aria-label={"Spend " + label}
                    disabled={!value}
                    onClick={() => edit({ marker, by: -1 })}
                  >
                    −
                  </button>
                  <b>{value}</b>
                  <button aria-label={"Gain " + label} onClick={() => edit({ marker, by: 1 })}>
                    +
                  </button>
                </>
              )}
              {value > 6 && <small>Check limit 6</small>}
            </div>
          )
        })}
        <Select
          label="Model condition"
          value={s.condition}
          choices={conditions.map((c) => [
            c,
            s.wheel && c === "Down"
              ? "Down → +1 Blood"
              : s.wheel && c === "Out of Action"
                ? "OOA → clear Blood & wheel"
                : c,
          ])}
          set={(condition) => edit({ condition: condition as typeof s.condition })}
        />
        {spells.length > 0 && (
          <>
            <p>
              {castingNote(token.profile)} Adjust each contributor manually. Ticking a spell records
              its use for this activation only.
            </p>
            {spells.map((a) => (
              <label>
                <input
                  disabled={!run}
                  type="checkbox"
                  checked={!!run?.spells?.includes(a.Name)}
                  onChange={() => edit({ spell: a.Name })}
                />
                {a.Name} · {a.Goetic}
              </label>
            ))}
          </>
        )}
      </details>
      {error && <p role="alert">{error}</p>}
    </>
  )
}

type Counts = NonNullable<Force["counts"]>
export function Overview({
  battle,
  f,
  band,
  r,
  faction,
  live,
  adjust,
}: {
  battle: Battle
  f: Force
  band: Shared
  r: ReturnType<typeof fieldReport>
  faction: string
  live: (f: Force, m: { id: string; template: string }) => Live | null | undefined
  adjust?: (counts: Counts) => void
}) {
  const rows = r.selected.map(({ m }, i) => ({
    name: i + 1 + " · " + m.name,
    state: live(f, m)?.state,
    companion: !!r.teams.byId.get(m.id)?.companion,
  }))
  const c = census(rows, f.counts)
  const tips = guidance(faction, band.plan.list)
  const names = (a: typeof c.out) => a.map((x) => x.name).join(", ") || "—"
  const counts = f.counts ?? noAdjustments
  return (
    <div class="overview">
      <p class="cue">{tips[phases.indexOf(battle.phase)]}</p>
      <details>
        <summary>
          Initiative {c.initiative} · Morale {c.losses}/{c.morale} · Out {c.out.length}
          {c.missing.length ? " · Partial" : ""}
        </summary>
        <p>Standing · {names(c.standing)}</p>
        <p>Down · {names(c.down)}</p>
        {c.pets.length > 0 && (
          <p>
            Companions counted for initiative only · {names(c.pets)}. Adjust for absent or fallen
            companions.
          </p>
        )}
        {c.missing.length > 0 && (
          <p>Unknown condition · {names(c.missing)}. Only included in the morale base.</p>
        )}
        <p>
          Morale · {c.losses} Down or Out of {c.morale} selected. Half rounded up · {c.threshold}
        </p>
        {adjust && (
          <>
            {(["initiative", "morale", "losses"] as const).map((k) => (
              <div class="payment">
                <span>
                  {k === "morale"
                    ? "Morale base"
                    : k === "initiative"
                      ? "Initiative"
                      : "Down / Out"}{" "}
                  ±
                </span>
                <button
                  disabled={counts[k] <= -999 || c[k] <= 0}
                  aria-label={"Decrease " + k}
                  onClick={() => adjust({ ...counts, [k]: counts[k] - 1 })}
                >
                  −
                </button>
                <b>{counts[k]}</b>
                <button
                  aria-label={"Increase " + k}
                  disabled={counts[k] >= 999}
                  onClick={() => adjust({ ...counts, [k]: counts[k] + 1 })}
                >
                  +
                </button>
              </div>
            ))}
            <button onClick={() => adjust(noAdjustments)}>Clear adjustments</button>
          </>
        )}
      </details>
      {c.out.length > 0 && <p>Out · {names(c.out)}</p>}
      {c.losses > c.morale || c.losses < 0 || c.initiative < 0 || c.morale < 0 ? (
        <p class="warning">Review count adjustments.</p>
      ) : null}
      <details>
        <summary>Faction reminders · {faction}</summary>
        {tips.map(
          (tip, i) =>
            battle.phase !== phases[i] && (
              <p>
                <b>{phases[i]}</b> · {tip}
              </p>
            ),
        )}
        {r.selected.map(({ m, result }) => {
          const profile = live(f, m)?.profile ?? result?.profile
          if (!profile?.abilities.length) return null
          return (
            <details>
              <summary>
                {m.name} · {profile.abilities.length}
              </summary>
              {profile.abilities.map((a) => (
                <p>
                  <b>{a.Name}</b> {a.Goetic} · {a.Description}
                </p>
              ))}
            </details>
          )
        })}
      </details>
    </div>
  )
}
