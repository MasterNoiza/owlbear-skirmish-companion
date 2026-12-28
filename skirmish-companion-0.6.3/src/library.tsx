import { availableStarters, starterPlan } from "./starters.ts"
import { isPower } from "./goetic.ts"
import { Fireteams, FireteamEditor, Partner } from "./fireteam-view.tsx"
import { withoutMember } from "./fireteams.ts"
import { sceneData } from "./catalog.ts"
import { changedMembers, equip, matchesSource, sameIds } from "./linked.ts"
import { links, place, type DemoBridge } from "./libraryStore.ts"
import { useWindowState, WindowTitle } from "./move.tsx"
import { useEffect, useRef, useState, useMemo } from "preact/hooks"
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  ChevronRight,
  Copy,
  Download,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-preact"
import OBR from "@owlbear-rodeo/sdk"
import { check, listNames } from "./armoury.ts"
import { useBook } from "./catalog.ts"
import { ask } from "./dialog.ts"
import { LoadoutEditor, ModifierNotes, Select } from "./loadout.tsx"
import { useMode } from "./sheet.tsx"
import {
  asWarbandTemplate,
  budgetLimits,
  createFromTemplate,
  isActiveWarband,
  modelChoices,
  portablePlan,
  copyMember,
  copyPlan,
  createPlan,
  parsePlan,
  totals,
  verifyPlan,
  type Member,
  type Plan,
} from "./roster.ts"
import {
  current,
  changeLocal,
  changeScene,
  canEdit,
  librarySlot,
  localPlans,
  pushLoadouts,
  scenePlans,
  type Shared,
} from "./sync.ts"

function download(p: Plan) {
  const a = document.createElement("a")
  a.download = p.name.replace(/[^a-z0-9_-]+/gi, "-") + "." + p.kind + ".json"
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(portablePlan(p), null, 2)], { type: "application/json" }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
type Draft = { p: Plan; original?: Plan; shared?: Shared }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
function message(e: unknown) {
  return e instanceof Error
    ? e.message
    : typeof e === "string"
      ? e
      : "Operation failed. Check scene permissions or use JSON export."
}
export function Library({
  demo,
  target,
  close,
}: {
  demo?: DemoBridge
  target?: string
  close: () => void
}) {
  const { mobile, picker } = useMode()
  const { book, error } = useBook(!!demo)
  const user = demo ? "demo" : OBR.player.id
  const slot = librarySlot(user)
  const [gm, role] = useState(!!demo)
  const [local, setLocal] = useState<Plan[]>([])
  const [scene, setScene] = useState<Shared[]>([])
  const [assigned, track] = useState<ReturnType<typeof links>>([])
  const [tab, switchTo] = useWindowState<"Private" | "Scene" | "Templates">(
    "library-tab",
    "Private",
  )
  const [draft, edit] = useWindowState<Draft | undefined>("library-draft", undefined)
  const [editor, model] = useWindowState<{ member?: Member; team?: number } | undefined>(
    "library-editor",
    undefined,
  )
  const [busy, wait] = useState(false)
  const [problem, fail] = useState("")
  const [storageError, storageFail] = useState("")
  const [notice, notify] = useState("")
  const stopped = useRef(false)
  const scroll = useRef<HTMLDivElement>(null)
  const top = () => scroll.current?.scrollTo(0, 0)
  const p = draft?.p
  const saved = draft?.original
  const shared = draft?.shared
  const modelTemplate = p?.kind === "template"
  const template = !!p && !isActiveWarband(p)
  const dirty = !!p && !same(p, saved)
  const editable = !shared || canEdit(shared, gm, user)
  const live = scene.find((s) => s.plan.id === p?.id)
  const stale = shared
    ? live?.revision !== shared.revision
    : saved &&
      !same(
        local.find((t) => t.id === p?.id),
        saved,
      )
  const ready = !!book.catalog.units.length
  const lists = useMemo(() => listNames(book.catalog), [book.catalog])
  const suggestions = useMemo(() => availableStarters(book.catalog), [book.catalog])
  const budget = p && budgetLimits(p)
  const summary = useMemo(() => p && totals(book, p, true), [p, book])
  const templates = useMemo(() => (p ? modelChoices(local, p.list) : []), [local, p?.list])
  const entries =
    tab === "Scene"
      ? scene.map((s) => s.plan)
      : local.filter((t) => isActiveWarband(t) === (tab === "Private"))
  useEffect(() => {
    stopped.current = false
    function readLocal(event?: StorageEvent) {
      if (event?.key && event.key !== slot) return
      try {
        setLocal(localPlans(slot))
        storageFail("")
      } catch (e) {
        storageFail("Private library unavailable · " + message(e))
      }
    }
    readLocal()
    window.addEventListener("storage", readLocal)
    const off = [() => window.removeEventListener("storage", readLocal)]
    if (!demo) {
      let n = 0
      const exit = () => {
        stopped.current = true
        close()
      }
      function sync(data: Record<string, unknown>) {
        n++
        try {
          setScene((prev) => {
            const next = scenePlans(data)
            return same(prev, next) ? prev : next
          })
        } catch (e) {
          fail(message(e))
        }
      }
      off.push(
        OBR.scene.onMetadataChange(sync),
        OBR.scene.onReadyChange((r) => {
          if (!r) exit()
        }),
      )
      async function start() {
        const metadata = sceneData()
        const isGM = (await OBR.player.getRole()) === "GM"
        if (stopped.current) return
        role(isGM)
        off.push(
          OBR.player.onChange((player) => {
            if ((player.role === "GM") !== isGM) exit()
          }),
        )
        const data = await metadata
        if (stopped.current) return
        if (!n) sync(data)
        if (isGM) {
          let updated = false
          off.push(
            OBR.scene.items.onChange((items) => {
              updated = true
              track((prev) => {
                const next = links(items)
                return same(prev, next) ? prev : next
              })
            }),
          )
          const items = await OBR.scene.items.getItems()
          if (!updated && !stopped.current) track(links(items))
        }
      }
      void start().catch((e) => fail(message(e)))
    }
    return () => {
      stopped.current = true
      off.forEach((f) => f())
    }
  }, [slot])
  // Refresh clean views in place. Never replace an active form or unsaved draft.
  useEffect(() => {
    if (!saved || dirty || busy || editor) return
    if (shared) {
      if (live && live.revision !== shared.revision)
        edit({ p: live.plan, original: live.plan, shared: live })
    } else {
      const latest = local.find((v) => v.id === saved.id)
      if (latest && !same(saved, latest)) edit({ p: latest, original: latest })
    }
  }, [local, scene, editor, busy, dirty, saved, shared])
  function clear() {
    fail("")
    notify("")
  }
  function run(f: () => Promise<void>) {
    if (busy) return
    clear()
    wait(true)
    void f()
      .catch((e) => {
        fail(message(e))
        top()
      })
      .finally(() => wait(false))
  }
  function open(next?: Draft) {
    clear()
    edit(next)
    model(undefined)
    top()
  }
  function leave(quit = false) {
    if (!dirty && !editor) {
      if (quit) close()
      else open()
      return
    }
    run(async () => {
      if ((dirty || editor) && !(await ask("Discard unsaved changes?"))) return
      if (quit) close()
      else open()
    })
  }
  function patch(changes: Partial<Plan>) {
    if (!draft || !editable) return
    clear()
    edit({ ...draft, p: { ...draft.p, ...changes } })
  }
  function put(m: Member) {
    const members = p!.members
    const prior = members.find((t) => t.id === m.id)
    const reset = prior && prior.template !== m.template
    patch({
      ...(reset ? { ...withoutMember(p!, m.id) } : {}),
      members: prior ? members.map((t) => (t.id === m.id ? m : t)) : [...members, m],
    })
    if (reset)
      notify(
        summary?.teams.partners.has(m.id)
          ? "Unit type changed. Its previous fireteam was disbanded."
          : p!.bonds?.some((b) => b.construct === m.id || b.alchemist === m.id)
            ? "Unit type changed. Previous alchemist link cleared."
            : "Unit type changed.",
      )
  }
  function insert(plan: Plan) {
    const copy = verifyPlan(book, plan)
    setLocal(changeLocal(slot, undefined, copy))
    switchTo(isActiveWarband(copy) ? "Private" : "Templates")
    open({ p: copy, original: copy })
  }
  function save() {
    run(async () => {
      const plan = verifyPlan(book, { ...p!, name: p!.name.trim() })
      if (shared) {
        const updated = await changeScene(book, shared, plan, () => stopped.current)
        setScene(updated)
        open({ p: plan, original: plan, shared: updated.find((s) => s.plan.id === plan.id) })
      } else {
        if (saved && isActiveWarband(saved)) {
          check(
            same(
              localPlans(slot).find((v) => v.id === saved.id),
              saved,
            ),
            "Private plan changed. Reopen it.",
          )
          if (demo) {
            const changes = changedMembers(saved, plan)
            const changesets = demo.units.flatMap((unit, i) => {
              const link = unit.profile.kit?.settings.link
              if (link?.band !== plan.id || !matchesSource(link, String(i), false, user, false))
                return []
              const change = changes.get(link.member)
              return change ? [{ i, unit: equip(unit, change.old, change.next, book) }] : []
            })
            for (const result of changesets) demo.update(result.i, result.unit)
          } else if (gm) await pushLoadouts(book, saved, plan, false, () => stopped.current)
        }
        setLocal(changeLocal(slot, saved, plan))
        open({ p: plan, original: plan })
      }
      notify(shared ? "Scene updated." : "Saved in this browser.")
    })
  }
  function publish() {
    run(async () => {
      const plan = verifyPlan(book, p!)
      if (
        !(await ask(
          (live
            ? "Replace the scene copy, including any edits made there? "
            : "Share this warband? ") + "Everyone in the scene can see all models in this roster.",
        ))
      )
        return
      check(
        same(
          localPlans(slot).find((t) => t.id === plan.id),
          plan,
        ),
        "Private plan changed. Reopen it.",
      )
      setScene(await changeScene(book, live, plan, () => stopped.current))
      notify("Shared with the scene. The private copy stays separate.")
      top()
    })
  }
  function remove() {
    run(async () => {
      if (
        !(await ask(
          (shared ? "Remove from this scene" : "Delete from this browser") +
            " · " +
            saved!.name +
            "? Placed cards stay on their tokens.",
        ))
      )
        return
      if (shared) setScene(await changeScene(book, shared, undefined, () => stopped.current))
      else setLocal(changeLocal(slot, saved))
      open()
    })
  }
  function importFile(file: File) {
    run(async () => {
      check(file.size <= 4000000, "Library file too large.")
      const filePlan = portablePlan(parsePlan(JSON.parse(await file.text())))
      const makeTemplate = tab === "Templates" && filePlan.kind === "warband"
      let plan = makeTemplate ? asWarbandTemplate(filePlan) : filePlan
      const existing = localPlans(slot)
      if (
        makeTemplate &&
        existing.some((t) => t.asTemplate && t.name === plan.name && t.list === plan.list)
      ) {
        if (
          !(await ask("A warband template with this name already exists. Import a separate copy?"))
        )
          return
        plan = copyPlan(plan)
      } else if (existing.some((t) => t.id === plan.id)) {
        if (!(await ask("This ID already exists. Import a new copy with independent IDs?"))) return
        plan = copyPlan(plan)
      }
      insert(plan)
      notify(
        makeTemplate
          ? "Warband template saved. Use Create warband to make a private copy."
          : "Imported and checked against the current armoury.",
      )
    })
  }
  function useWarbandTemplate(source: Plan) {
    run(async () => {
      const name = await ask("Name your new private warband", source.name)
      if (name === null) return
      check(name.trim() && name.trim().length <= 100, "Enter a warband name of 1–100 characters.")
      insert(createFromTemplate(source, name))
      notify("Private warband created. The template is unchanged.")
    })
  }
  function storeTemplate(m: Member) {
    run(async () => {
      const name = await ask("Name this loadout template", m.name)
      if (name === null) return
      const plan = verifyPlan(book, {
        ...createPlan("template", p!.list),
        campaign: p!.campaign,
        name: name.trim(),
        members: [{ ...copyMember(m), fielded: true }],
      })
      setLocal(changeLocal(slot, undefined, plan))
      notify("Template saved · " + name)
      top()
    })
  }
  function assign(m: Member) {
    run(async () => {
      if (demo)
        check(
          same(
            localPlans(slot).find((t) => t.id === saved?.id),
            saved,
          ),
          "Private plan changed. Reopen it.",
        )
      if (await place(book, p!, m, shared, demo, target, () => stopped.current)) {
        if (target || demo) close()
        else {
          notify(m.name + " assigned. Battle state preserved.")
          top()
        }
      }
    })
  }
  const start = (kind: Plan["kind"]) =>
    open({ p: createPlan(kind, book.catalog.units[0]?.list ?? "") })
  const dismiss = () => {
    model(undefined)
    top()
  }
  return (
    <div class={"sheet library " + (mobile ? "mobile " : "") + (dirty ? "dirty" : "")}>
      <header>
        <WindowTitle busy={busy}>
          {editor?.team !== undefined ? "Fireteam" : editor ? "Loadout" : "Warbands"}
        </WindowTitle>
        {picker}
        <button class="close" aria-label="Close" disabled={busy} onClick={() => leave(true)}>
          <X />
        </button>
      </header>
      <div class="paper kit" ref={scroll}>
        {storageError && <p role="alert">{storageError}</p>}
        {error && <p role="alert">{error}</p>}
        {problem && <p role="alert">{problem}</p>}
        {notice && (
          <p role="status" class="lib-note">
            {notice}
          </p>
        )}
        {!ready && (
          <p class="warning">
            Ask the GM to publish an armoury for this scene. Saved files can still be exported.
          </p>
        )}
        {editor?.team !== undefined && p && summary ? (
          <FireteamEditor
            current={p.fireteams ?? []}
            teams={summary.teams}
            index={editor.team}
            editable={editable && ready}
            cancel={dismiss}
            change={(fireteams) => {
              patch({ fireteams })
              dismiss()
            }}
          />
        ) : editor && p ? (
          <LoadoutEditor
            roster={{
              list: p.list,
              campaign: p.campaign,
              member: editor.member,
              save: put,
              otherModels: p.members
                .filter((m) => m.id !== editor.member?.id)
                .map((m) => m.template),
              otherItems: p.members
                .filter((m) => m.id !== editor.member?.id)
                .flatMap((m) => m.items),
            }}
            book={book}
            done={dismiss}
            cancel={dismiss}
          />
        ) : (
          <fieldset disabled={busy}>
            {target && (
              <p class="lib-note">Choose a saved warband member for the token you opened.</p>
            )}
            {!p || !summary ? (
              <div>
                <div class="tabs">
                  {(["Private", "Templates", "Scene"] as const).map((t) => (
                    <button
                      aria-pressed={tab === t}
                      disabled={t === "Scene" && !!demo}
                      onClick={() => {
                        clear()
                        switchTo(t)
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <h2>
                  {tab === "Private"
                    ? "My warbands"
                    : tab === "Templates"
                      ? "Warband & model templates"
                      : "Scene warbands"}
                </h2>
                <p class="muted">
                  {tab === "Scene"
                    ? "Visible to everyone in this scene. The publisher and GM can edit."
                    : tab === "Templates"
                      ? "Import a warband to keep its full roster as a template, or save a single model."
                      : "Saved in this browser. Export a JSON file for backup."}
                </p>
                {tab !== "Scene" && (
                  <div class="lib-actions">
                    <button
                      class="primary"
                      disabled={!ready}
                      onClick={() => start(tab === "Templates" ? "template" : "warband")}
                    >
                      <Plus />
                      New {tab === "Templates" ? "model template" : "warband"}
                    </button>
                    {ready && (
                      <label class="file">
                        <Upload />
                        Import JSON
                        <input
                          aria-label="Import JSON"
                          type="file"
                          accept=".json,application/json"
                          onChange={(e) => {
                            const el = e.currentTarget,
                              file = el.files?.[0]
                            el.value = ""
                            if (file) importFile(file)
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
                {tab === "Templates" && (
                  <details class="starters">
                    <summary>Starter warbands · 700 D</summary>
                    <p class="muted">
                      {suggestions.length
                        ? "Choose a roster to create a private copy. Costs follow your scene’s armoury."
                        : "Ask the GM to publish a compatible armoury to unlock starter warbands."}
                    </p>
                    {suggestions.map((s) => (
                      <button
                        key={s.list}
                        class="starter-choice"
                        onClick={() => useWarbandTemplate({ ...starterPlan(s), asTemplate: true })}
                      >
                        <Users />
                        <span>
                          {lists.get(s.list)}
                          <small>
                            {s.name} · {s.models.length} models
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                    ))}
                  </details>
                )}
                {entries.map((t) => (
                  <button
                    class="lib-entry"
                    key={t.id}
                    onClick={() =>
                      open({
                        p: t,
                        original: t,
                        shared: tab === "Scene" ? scene.find((s) => s.plan.id === t.id) : undefined,
                      })
                    }
                  >
                    {t.kind === "template" ? <BookmarkPlus /> : <Users />}
                    <span>
                      {t.name}
                      <small>
                        {t.asTemplate ? "Warband · " : t.kind === "template" ? "Model · " : ""}
                        {lists.get(t.list) ?? t.list} · {t.members.length}{" "}
                        {t.members.length === 1 ? "model" : "models"}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
                {!entries.length && tab !== "Templates" && (
                  <p class="lib-empty">
                    {tab === "Scene"
                      ? "No warbands shared yet."
                      : "Create your first warband or import a saved file."}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div class="form-actions">
                  <button onClick={() => leave()}>
                    <ArrowLeft />
                    Library
                  </button>
                  <small>
                    {shared ? "Scene" : template ? "Templates" : "Private"}
                    {dirty ? " · Draft" : ""}
                  </small>
                  {editable && (
                    <button
                      class="primary"
                      disabled={
                        !dirty ||
                        !!stale ||
                        !ready ||
                        !p.name.trim() ||
                        (modelTemplate && !p.members.length)
                      }
                      onClick={save}
                    >
                      <Check />
                      Save {template ? "template" : "warband"}
                    </button>
                  )}
                </div>
                {stale && (
                  <p role="alert">
                    Changed elsewhere. Reopen this entry before saving or assigning.
                  </p>
                )}
                <div class="lib-title">
                  <small>
                    {lists.get(p.list) ?? p.list} ·{" "}
                    {p.asTemplate
                      ? "Warband template"
                      : modelTemplate
                        ? "Model template"
                        : p.campaign
                          ? "Campaign"
                          : "Skirmish"}
                  </small>
                  <h2>{p.name || (template ? "New template" : "New warband")}</h2>
                </div>
                {saved?.asTemplate && (
                  <button
                    class="primary expand"
                    disabled={dirty || !!stale || !ready}
                    onClick={() => useWarbandTemplate(saved)}
                  >
                    <Plus />
                    Create warband
                  </button>
                )}
                {editable && (
                  <details class="lib-settings" key={saved ? "saved" : "new"} open={!saved}>
                    <summary>{template ? "Template settings" : "Name, list & budget"}</summary>
                    <div class="inputs">
                      <label>
                        {template ? "Template name" : "Warband name"}
                        <input
                          maxLength={100}
                          value={p.name}
                          onInput={(e) => patch({ name: e.currentTarget.value })}
                        />
                      </label>
                      {p.members.length ? (
                        <label>
                          Faction / list
                          <input
                            disabled
                            title="Remove all members to change list"
                            value={lists.get(p.list) ?? p.list}
                          />
                        </label>
                      ) : (
                        <Select
                          wrap
                          label="Faction / list"
                          value={p.list}
                          set={(list) => patch({ list, specialistForce: undefined })}
                          choices={[...lists]}
                        />
                      )}
                      {!modelTemplate &&
                        (
                          [
                            ["rosterDucats", "Roster budget (D)"],
                            ["ducats", "Force threshold (D)"],
                            ["fieldStrength", "Field Strength"],
                            ["glory", p.campaign ? "Glory available" : "Force Glory limit"],
                          ] as const
                        ).map(([k, label]) => (
                          <label>
                            {label}
                            {p.specialistForce && k !== "fieldStrength"
                              ? " · before adjustment"
                              : ""}
                            <input
                              type="number"
                              step={1}
                              min={0}
                              placeholder="Optional"
                              value={p[k] ?? ""}
                              onInput={(e) =>
                                patch({
                                  [k]:
                                    e.currentTarget.value === ""
                                      ? null
                                      : e.currentTarget.valueAsNumber,
                                })
                              }
                            />
                          </label>
                        ))}
                    </div>
                    <label class="all">
                      <input
                        type="checkbox"
                        checked={p.campaign}
                        onChange={(e) => patch({ campaign: e.currentTarget.checked })}
                      />
                      Campaign access
                    </label>
                    {!modelTemplate && p.list === "pap" && (
                      <>
                        <label class="all">
                          <input
                            type="checkbox"
                            checked={!!p.specialistForce}
                            onChange={(e) =>
                              patch({ specialistForce: e.currentTarget.checked ? true : undefined })
                            }
                          />
                          Specialist Force · −200 D / +11 G
                        </label>
                        <p class="lib-note">
                          Enter the agreed budgets above. Applies once to each entered limit. Leave
                          off for amounts already adjusted. Enter 0 for no starting Glory. A new
                          campaign starts at 500 D and 11 G.
                        </p>
                      </>
                    )}
                  </details>
                )}
                {!modelTemplate && (
                  <div class="lib-summary">
                    <div>
                      <small>Roster · {p.members.length}</small>
                      <strong>
                        {summary.incomplete ? "≥ " : ""}
                        {summary.roster.ducats}
                        {budget!.rosterDucats !== null ? " / " + budget!.rosterDucats : ""} D
                      </strong>
                      <span>{summary.roster.glory} G</span>
                    </div>
                    <div>
                      <small>Battle defaults</small>
                      <span>
                        {budget!.ducats ?? "—"} D ·{" "}
                        {p.campaign ? "Campaign" : (budget!.glory ?? "—") + " G"}
                      </span>
                      <span>Field Strength · {p.fieldStrength ?? "—"}</span>
                    </div>
                    {p.specialistForce && <p>Specialist Force · adjusted budgets</p>}
                    {p.campaign && budget!.glory !== null && (
                      <p>Campaign resource · {budget!.glory} Glory available</p>
                    )}
                  </div>
                )}
                {summary.checks.length > 0 && (
                  <details class="roster-limits">
                    <summary>Roster limits · all models</summary>
                    {summary.checks.map(({ label, value, min, max, unit = "" }) => (
                      <div
                        class={
                          (min !== undefined && value < min) || (max !== undefined && value > max)
                            ? "outside"
                            : ""
                        }
                      >
                        <span>{label}</span>
                        <b>
                          {value}
                          {unit} /{" "}
                          {min !== undefined && min !== max
                            ? max === undefined
                              ? "min " + min
                              : min + "–"
                            : ""}
                          {max}
                          {unit}
                        </b>
                      </div>
                    ))}
                  </details>
                )}
                {summary.warnings.map((w) => (
                  <p class="warning">{w}</p>
                ))}
                {editable && (!modelTemplate || !p.members.length) && (
                  <div class="lib-actions">
                    <button
                      disabled={!ready || !lists.has(p.list)}
                      class="primary"
                      onClick={() => {
                        clear()
                        model({})
                        top()
                      }}
                    >
                      <Plus />
                      {modelTemplate ? "Choose model" : "Recruit model"}
                    </button>
                    {!modelTemplate && templates.length > 0 && (
                      <Select
                        key={p.members.length}
                        label="From template"
                        value=""
                        choices={[["", "Choose template"], ...templates.map((t) => [t.id, t.name])]}
                        set={(id) => {
                          const t = templates.find((t) => t.id === id)
                          if (t) put({ ...copyMember(t.member), fielded: true })
                        }}
                      />
                    )}
                  </div>
                )}
                {!modelTemplate && (
                  <Fireteams
                    teams={summary.teams}
                    current={p.fireteams ?? []}
                    editable={editable && ready}
                    change={(fireteams) => patch({ fireteams })}
                    edit={(team) => {
                      clear()
                      model({ team })
                      top()
                    }}
                  />
                )}
                {!modelTemplate &&
                  p.list === "wis" &&
                  p.members.map((m, i) => {
                    if (m.template !== "wish") return null
                    const links = p.bonds ?? []
                    const current = links.find((b) => b.construct === m.id)?.alchemist
                    const others = links.filter((b) => b.construct !== m.id)
                    return (
                      <fieldset key={m.id} disabled={!editable || !ready}>
                        <Select
                          label={"Alchemist for " + (i + 1) + " · " + m.name}
                          value={current ?? ""}
                          choices={[
                            ["", "Unassigned"],
                            ...p.members.flatMap((a, j) =>
                              a.template === "wisa" && !others.some((b) => b.alchemist === a.id)
                                ? [[a.id, j + 1 + " · " + a.name]]
                                : [],
                            ),
                          ]}
                          set={(id) =>
                            patch({
                              bonds: id ? [...others, { construct: m.id, alchemist: id }] : others,
                            })
                          }
                        />
                        {!current && (
                          <p class="warning">Assign a Jabirean Alchemist before deployment.</p>
                        )}
                      </fieldset>
                    )
                  })}
                {summary.rows.map(({ m, result, error }, i) => {
                  const linked = (
                    demo
                      ? demo.units.flatMap((u, i) => {
                          const kit = u.profile.kit,
                            l = kit?.settings.link
                          return l && (!l.token || l.token === String(i))
                            ? [
                                {
                                  ...l,
                                  token: String(i),
                                  ids: kit!.ids,
                                  template: kit!.settings.template,
                                },
                              ]
                            : []
                        })
                      : assigned
                  ).filter(
                    (l) =>
                      l.band === p.id &&
                      l.member === m.id &&
                      matchesSource(l, l.token, !!shared, user, !!live),
                  )
                  const copies = linked.length
                  const different =
                    !template &&
                    gm &&
                    !dirty &&
                    !stale &&
                    copies === 1 &&
                    linked[0].template === m.template &&
                    !sameIds(linked[0].ids, m.items)
                  return (
                    <article class="lib-member" key={m.id}>
                      <div class="lib-head">
                        <small>{String(i + 1).padStart(2, "0")}</small>
                        <strong>{m.name}</strong>
                        <b>
                          {result
                            ? result.cost.ducats +
                              (summary.teams.partners.get(m.id)?.fee ?? 0) +
                              " D · " +
                              result.cost.glory +
                              " G"
                            : "—"}
                        </b>
                      </div>
                      <div class="lib-gear">
                        {result && (
                          <>
                            <b>{result.profile.unit}</b>
                            {[...result.fixed, ...result.chosen]
                              .filter((o) => !isPower(o))
                              .map((o) => " · " + o.name)}
                          </>
                        )}
                      </div>
                      {result?.profile.abilities.some((a) => a.Goetic) && (
                        <div class="lib-powers">
                          <strong>Goetic Powers</strong>
                          {result.profile.abilities
                            .filter((a) => a.Goetic)
                            .map((a) => (
                              <div>
                                <span>{a.Name}</span> <b>{a.Goetic}</b>
                              </div>
                            ))}
                        </div>
                      )}
                      {result?.chosen
                        .filter((o) =>
                          o.note?.match(
                            /Recruitment only|Free at recruitment|Replacement$|First follower|Second follower|Weapon Collections/i,
                          ),
                        )
                        .map((o) => (
                          <div class="lib-note">
                            {o.name} · {o.note} · {o.ducats} D / {o.glory} G
                          </div>
                        ))}
                      {!modelTemplate && <Partner teams={summary.teams} id={m.id} />}
                      {error && <p role="alert">{error}</p>}
                      {result && <ModifierNotes profile={result.profile} />}
                      {result?.warnings.map((w) => (
                        <p class="warning">{w}</p>
                      ))}
                      <div class="lib-tools">
                        {!modelTemplate && summary.teams.byId.get(m.id)?.exempt && (
                          <small>Exempt from Field Strength</small>
                        )}
                        {editable && (
                          <>
                            <button
                              disabled={!ready}
                              onClick={() => {
                                clear()
                                model({ member: m })
                                top()
                              }}
                            >
                              <Pencil />
                              Edit
                            </button>
                            {!modelTemplate && (
                              <>
                                <button
                                  aria-label={"Duplicate " + m.name}
                                  title="Duplicate model"
                                  onClick={() => put(copyMember(m))}
                                >
                                  <Copy />
                                </button>
                                <button
                                  aria-label={"Save " + m.name + " as template"}
                                  title="Save as template"
                                  onClick={() => storeTemplate(m)}
                                >
                                  <BookmarkPlus />
                                </button>
                                <button
                                  aria-label={"Remove " + m.name}
                                  title="Remove model"
                                  onClick={() =>
                                    run(async () => {
                                      if (
                                        await ask(
                                          "Remove " +
                                            m.name +
                                            " from the roster?" +
                                            (summary.teams.partners.has(m.id)
                                              ? " This also disbands its fireteam."
                                              : ""),
                                        )
                                      )
                                        patch(withoutMember(p, m.id))
                                    })
                                  }
                                >
                                  <Trash2 />
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      {different && (
                        <div class="warning">
                          Linked token equipment differs ·{" "}
                          {linked[0].ids
                            .map((id) => book.catalog.items.find((o) => o.id === id)?.name ?? id)
                            .join(", ") || "No purchases"}
                          <div class="lib-tools">
                            <button
                              disabled={!ready}
                              onClick={() => put({ ...m, items: linked[0].ids.slice() })}
                            >
                              Use token loadout
                            </button>
                            <button
                              disabled={!ready}
                              onClick={() =>
                                run(async () => {
                                  if (
                                    !(await ask(
                                      "Apply the saved warband equipment to " +
                                        m.name +
                                        "? Token settings and markers stay unchanged.",
                                    ))
                                  )
                                    return
                                  const earlier = { ...m, items: linked[0].ids.slice() }
                                  if (demo) {
                                    const index = Number(linked[0].token)
                                    demo.update(index, equip(demo.units[index], earlier, m, book))
                                  } else {
                                    if (shared) await current(p.id, shared)
                                    else
                                      check(
                                        same(
                                          localPlans(slot).find((t) => t.id === p.id),
                                          saved,
                                        ),
                                        "Private plan changed. Reopen it.",
                                      )
                                    const old = {
                                      ...p,
                                      members: p.members.map((v) => (v.id === m.id ? earlier : v)),
                                    }
                                    check(
                                      await pushLoadouts(
                                        book,
                                        old,
                                        p,
                                        !!shared,
                                        () => stopped.current,
                                      ),
                                      "Token unavailable. Reopen the warband.",
                                    )
                                  }
                                  notify("Token loadout updated.")
                                  top()
                                })
                              }
                            >
                              Use warband loadout
                            </button>
                          </div>
                        </div>
                      )}
                      {gm && !template && (
                        <div class="lib-place">
                          {copies > 0 && <small>{copies} linked</small>}

                          <button
                            title={dirty ? "Save changes first" : ""}
                            disabled={dirty || !!stale || !result || !ready}
                            onClick={() => assign(m)}
                          >
                            {target ? "Assign to this token" : "Assign to selected token"}
                          </button>
                        </div>
                      )}
                    </article>
                  )
                })}
                {stale && dirty && (
                  <button
                    onClick={() =>
                      run(async () => {
                        insert(copyPlan(p))
                        notify("Saved a separate private copy.")
                      })
                    }
                  >
                    <Copy />
                    Save draft as private copy
                  </button>
                )}
                {saved && (
                  <div class="lib-actions lib-files">
                    {!demo && !shared && !template && (
                      <button
                        disabled={dirty || !!stale || !!(live && !canEdit(live, gm, user))}
                        onClick={publish}
                      >
                        <Share2 />
                        {live ? "Update scene copy" : "Share to scene"}
                      </button>
                    )}
                    <button disabled={dirty} onClick={() => download(saved)}>
                      <Download />
                      Export JSON
                    </button>
                    <button
                      disabled={dirty || !ready}
                      onClick={() => run(async () => insert(copyPlan(saved)))}
                    >
                      <Copy />
                      {shared ? "Copy to private" : "Duplicate"}
                    </button>
                    {editable && (
                      <button disabled={dirty || !!stale} onClick={remove}>
                        <Trash2 />
                        {shared ? "Unshare" : "Delete"}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </fieldset>
        )}
      </div>
    </div>
  )
}
