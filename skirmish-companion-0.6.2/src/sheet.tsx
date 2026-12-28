import { miniInches } from "./terrain.ts"
import { uses, wheelName, wheelProfile } from "./usage.ts"
import { separatePowers, castingNote, blockedPower } from "./goetic.ts"
import type { Offer } from "./armoury.ts"
import { useWindowState, WindowTitle } from "./move.tsx"
import { isOpen, openWindow, viewport } from "./windows.ts"
import { battlekit } from "./battlekit.ts"
import { ask } from "./dialog.ts"
import { markerIcons } from "./markerIcons.ts"
import { useEffect, useState } from "preact/hooks"
import {
  X,
  Users,
  Monitor,
  Smartphone,
  Pencil,
  Plus,
  Minus,
  Check,
  Mountain,
  Shield,
  Swords,
  Crosshair,
  Footprints,
  CircleDashed,
  Ruler,
  Backpack,
  Tags,
  Tag,
  ArrowDownCircle,
  Sparkles,
  Coins,
  Star,
  Trash2,
  BookOpen,
  LockKeyhole,
  ChevronRight,
  LayoutGrid,
  ChevronDown,
} from "lucide-preact"
import OBR from "@owlbear-rodeo/sdk"
import {
  blank,
  conditions,
  counters,
  fields,
  groups,
  stats,
  ns,
  parseHeight,
  type Profile,
  type Group,
  type Change,
  type State,
  type Entry,
} from "./model.ts"
import { type Session } from "./owl.ts"

import { LoadoutEditor, ModifierNotes } from "./loadout.tsx"
import { useBook } from "./catalog.ts"

const pref = ns + "/layout"
function mode() {
  try {
    const stored = localStorage.getItem(pref)
    if (stored) return stored === "mobile"
  } catch {
    /* Some embedded browsers disable local storage. */
  }
  return matchMedia("(pointer: coarse)").matches
}
export function useMode() {
  const [mobile, set] = useState(mode)
  useEffect(() => {
    const update = (e: StorageEvent) => {
      if (e.key === pref) set(mode())
    }
    window.addEventListener("storage", update)
    return () => window.removeEventListener("storage", update)
  }, [])
  const picker = (
    <div class="switch" aria-label="Layout">
      {[Monitor, Smartphone].map((Icon, i) => (
        <button
          type="button"
          aria-pressed={mobile === !!i}
          title={i ? "Mobile" : "Desktop"}
          aria-label={i ? "Mobile" : "Desktop"}
          onClick={() => {
            set(!!i)
            try {
              localStorage.setItem(pref, i ? "mobile" : "desktop")
            } catch {
              /* session only */
            }
          }}
        >
          <Icon size={16} />
          <span>{i ? "Mobile" : "Desktop"}</span>
        </button>
      ))}
    </div>
  )
  return { mobile, picker }
}

const icons = {
  weapons: Swords,
  armor: Shield,
  equipment: Backpack,
  keywords: Tags,
  abilities: Sparkles,
}
const groupNames = Object.keys(groups) as Group[]
const singular = {
  weapons: "weapon",
  armor: "armor",
  equipment: "equipment",
  keywords: "keyword",
  abilities: "ability",
}

function ItemKeywords({ value }: { value?: string }) {
  if (!value?.trim()) return null
  return (
    <div class="item-keywords">
      <Tag aria-label="Keywords" />
      <span>{value}</span>
    </div>
  )
}

// Manual reminders, based on the comprehensive rules, v1.1, pp. 16, 22–23.
function DownEffects() {
  return (
    <section class="down-effects" aria-label="Down effects">
      <h3>
        <ArrowDownCircle aria-hidden="true" /> Down effects
      </h3>
      <ul>
        <li>End this model’s activation if it was acting.</li>
        <li>
          <b>−1 DICE</b> on this model’s success rolls.
        </li>
        <li>
          <b>+1 INJURY DICE</b> against it in melee.
        </li>
        <li>No movement except falls or redeployment.</li>
        <li>
          Stand up on the next activation. Halve movement for that activation, including the charge
          bonus.
        </li>
      </ul>
      <details>
        <summary>Other situations</summary>
        <ul>
          <li>
            Within 1″ of a ledge, make a success roll before going Down. On failure, fall from the
            nearest ledge first.
          </li>
          <li>Bloodbath against this target costs 3 Blood Markers.</li>
          <li>Range can be measured to or from any part of the model.</li>
          <li>Exclude it from the initiative count. Count it toward the morale threshold.</li>
        </ul>
      </details>
    </section>
  )
}

function Explanation({ text }: { text?: string }) {
  return text ? (
    <details class="explanation">
      <summary>Details</summary>
      {text}
    </details>
  ) : null
}
function ProfileView({
  profile: p,
  offers,
  occupied,
}: {
  profile: Profile
  offers?: Offer[]
  occupied?: boolean
}) {
  const { powers, abilities } = separatePowers(p, offers)
  const summary = occupied ? { armour: "0", breakdown: "", warnings: [] } : battlekit(p)
  return (
    <section class="profile">
      <div class="stats">
        {stats.map((key, i) => {
          const Icon = [Footprints, Crosshair, Swords, Shield, CircleDashed, Ruler][i]
          return (
            <div key={key} title={fields[key]}>
              <small>
                <Icon />
                {key === "modelHeight" ? "Height" : fields[key]}
              </small>
              <b>{(key === "armour" ? summary.armour : p[key]) || "—"}</b>
              {key === "modelHeight" && miniInches(p.modelHeight) && (
                <span class="tr-height">{miniInches(p.modelHeight)}</span>
              )}
            </div>
          )
        })}
      </div>
      {summary.breakdown && (
        <details class="armour-detail">
          <summary>Armour breakdown</summary>
          {summary.breakdown}
        </details>
      )}
      <ModifierNotes profile={p} />
      {summary.warnings.map((w) => (
        <p class="warning">{w}</p>
      ))}
      {!!powers.length && (
        <section class="group powers" aria-label="Goetic Powers">
          <h3>
            <BookOpen />
            Goetic Powers
            <span class="rule" />
            <small>{powers.length}</small>
          </h3>
          {powers.map((a) => {
            const blocked = blockedPower(p, a.Name)
            return (
              <article class="power-row">
                <div>
                  <strong>{a.Name}</strong>
                  <b>{a.Goetic}</b>
                </div>
                {blocked && <p class="warning">{blocked}</p>}
                <Explanation text={a.Description} />
                <small>{a["Values / costs"]}</small>
              </article>
            )
          })}
          {powers.some((a) => a.Goetic.startsWith("Spell")) && (
            <details class="casting">
              <summary>Casting reminders</summary>
              {castingNote(p)} Choose a variable cost before casting. Each spell is normally usable
              once per activation. Follow the timing on each spell.
            </details>
          )}
        </section>
      )}
      {groupNames.map((k) => {
        const rows = k === "abilities" ? abilities : p[k]
        const Icon = icons[k]
        return (
          <section class={"group " + k}>
            <h3>
              <Icon />
              {k}
              <span class="rule" />
              <small>{rows.length}</small>
            </h3>
            {!rows.length && <span class="muted">None</span>}
            {rows.map((entry) =>
              k === "weapons" ? (
                <article class="weapon">
                  <div class="row">
                    <strong>{entry.Name}</strong>
                    <small>{entry.Type}</small>
                  </div>
                  <div class="attributes">
                    {["Range", "Dice", "Injury"].map((s) => (
                      <span>
                        <small>{s}</small> {entry[s] || "—"}
                      </span>
                    ))}
                  </div>
                  <ItemKeywords value={entry.Keywords} />
                  <Explanation text={entry["Special rules"]} />
                </article>
              ) : k === "armor" ? (
                <article class="armor-piece">
                  <div class="row">
                    <strong>{entry.Name}</strong>
                    {entry["Injury modifier"] && (
                      <span class="armor-mod">
                        <small>Injury</small>
                        {entry["Injury modifier"]}
                      </span>
                    )}
                  </div>
                  <ItemKeywords value={entry.Keywords} />
                  <Explanation text={entry.Description} />
                  {entry["Values / costs"] && <em>{entry["Values / costs"]}</em>}
                </article>
              ) : (
                <article>
                  {k === "keywords" && <Tag class="keyword-icon" aria-hidden="true" />}
                  <strong>{entry.Name}</strong>
                  {entry["Injury modifier"] && <em> · Armour {entry["Injury modifier"]}</em>}
                  {entry.Keywords && <ItemKeywords value={entry.Keywords} />}
                  <Explanation text={entry.Description} />
                  {entry["Values / costs"] && <em> {entry["Values / costs"]}</em>}
                </article>
              ),
            )}
          </section>
        )
      })}
      {!!p.guide?.length && (
        <details class="tune">
          <summary>Equipment keywords</summary>
          {p.guide.map((e) => (
            <p>
              <strong>{e.Name}</strong> · {e.Description}
            </p>
          ))}
        </details>
      )}
    </section>
  )
}

function BattleUses({
  profile,
  state,
  write,
}: {
  profile: Profile
  state: State
  write?: (op: Change) => void
}) {
  const rows = uses(wheelProfile(profile, state))
  if (!rows.length) return null
  const used = new Set(state.used)
  const count = rows.filter((r) => used.has(r.id)).length
  return (
    <section class="battle-uses" aria-label="Battle uses">
      <h3>
        <Check />
        Battle uses
        <span class="rule" />
        <small>
          {count} / {rows.length} used
        </small>
      </h3>
      {rows.map((r) => (
        <label
          key={r.id}
          class={used.has(r.id) && !(state.wheel && r.name === wheelName) ? "spent" : ""}
        >
          <span>
            <strong>{r.name}</strong>
            <small>
              {r.name === wheelName
                ? used.has(r.id)
                  ? "Uncheck to reset"
                  : "Check to occupy"
                : r.kind}
            </small>
          </span>
          <span>
            {r.name === wheelName && state.wheel ? "Occupied" : used.has(r.id) ? "Used" : "Ready"}
          </span>
          <input
            type="checkbox"
            aria-label={"Used · " + r.name}
            disabled={!write}
            checked={used.has(r.id)}
            onChange={(e) => {
              const spent = e.currentTarget.checked
              e.currentTarget.checked = !spent
              write?.({ use: r.id, spent })
            }}
          />
        </label>
      ))}
      {!!write && count > 0 && (
        <button
          class="reset-uses"
          onClick={async () => {
            if (
              await ask(
                "Restore all battle uses for this token? Markers and loadout stay unchanged.",
              )
            )
              write({ resetUses: true })
          }}
        >
          Reset uses
        </button>
      )}
    </section>
  )
}

function Status({
  state: s,
  write,
  court,
}: {
  court: boolean
  state: State
  write?: (op: Change) => void
}) {
  const [height, setHeight] = useState<string>()
  const [error, setError] = useState("")
  function apply() {
    try {
      if (height !== undefined) write?.({ elevation: parseHeight(height) })
      setHeight(undefined)
      setError("")
    } catch {
      setError("Enter a number such as -1.5.")
    }
  }
  return (
    <section class="status">
      <div class={"markers" + (court || s.sin ? " with-sin" : "")}>
        {[...counters, ...(court || s.sin ? ["sin" as const] : [])].map((key, i) => {
          const Icon = markerIcons[key]
          const off = i === 2 && !s.tracking
          if (off && !write) return null
          return (
            <div class={key + " counter"}>
              <small>
                <Icon />
                {key}
              </small>
              {off ? (
                <button class="enable" onClick={() => write?.({ toggle: "tracking" })}>
                  Enable
                </button>
              ) : (
                <div class="step">
                  {write && (
                    <button
                      aria-label={"Remove " + key}
                      disabled={!s[key]}
                      onClick={() => write({ counter: key, by: -1 })}
                    >
                      <Minus />
                    </button>
                  )}
                  <b>{s[key] ?? 0}</b>
                  {write && (
                    <button
                      aria-label={"Add " + key}
                      onClick={() => write({ counter: key, by: 1 })}
                    >
                      <Plus />
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div class="flags">
        {write ? (
          <label class="select">
            <select
              aria-label="Condition"
              value={s.condition}
              onChange={(e) => write({ condition: e.currentTarget.value as State["condition"] })}
            >
              {conditions.map((c) => (
                <option value={c}>
                  {s.wheel && c === "Down"
                    ? "Down → +1 Blood"
                    : s.wheel && c === "Out of Action"
                      ? "OOA → clear wheel"
                      : c}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
        ) : (
          <strong>{s.condition}</strong>
        )}
        {write ? (
          <button
            class="activation"
            aria-pressed={s.activated}
            onClick={() => write({ toggle: "activated" })}
          >
            <i>{s.activated && <Check />}</i>Activated
          </button>
        ) : (
          <span>{s.activated ? "Activated" : "Pending"}</span>
        )}
        <label class="height" title="Elevation in inches">
          <Mountain />
          {write ? (
            <input
              aria-label="Elevation"
              type="text"
              value={height ?? String(s.elevation)}
              onInput={(e) => setHeight(e.currentTarget.value)}
              onBlur={apply}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur()
              }}
            />
          ) : (
            s.elevation
          )}
          ″
        </label>
      </div>
      {s.tracking && write && (
        <button class="link" onClick={() => write({ toggle: "tracking" })}>
          Disable infection tracking
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function Editor({
  initial,
  commit,
  cancel,
}: {
  initial: Profile
  commit: (p: Profile) => Promise<void>
  cancel: () => void
}) {
  const [draft, setDraft] = useWindowState("sheet-draft", () => structuredClone(initial))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  function input(label: string, value: string, set: (v: string) => void, required = false) {
    return (
      <label>
        {label}
        {required ? " *" : ""}
        {["Description", "Special rules"].includes(label) ? (
          <textarea value={value} onInput={(e) => set(e.currentTarget.value)} />
        ) : (
          <input
            required={required}
            placeholder={label === fields.modelHeight ? "e.g. 38 mm or 1.5″" : undefined}
            value={value}
            onInput={(e) => set(e.currentTarget.value)}
          />
        )}
      </label>
    )
  }
  function update(group: Group, rows: Entry[]) {
    setDraft({ ...draft, [group]: rows })
  }
  return (
    <form
      class="editor"
      aria-busy={saving}
      onSubmit={async (e) => {
        e.preventDefault()
        if (saving) return
        setSaving(true)
        try {
          await commit(draft)
        } catch (ex) {
          setError(String(ex))
          setSaving(false)
        }
      }}
    >
      <div class="form-actions">
        <button type="button" onClick={cancel} disabled={saving}>
          Cancel
        </button>
        <button class="primary" disabled={saving}>
          <Check />
          Save profile
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={saving}>
        <h3>Unit profile</h3>
        <div class="inputs">
          {(Object.keys(fields) as (keyof typeof fields)[]).map((k) =>
            input(fields[k], draft[k], (v) => setDraft({ ...draft, [k]: v }), k === "unit"),
          )}
        </div>
        <label class="auto-armour">
          <input
            type="checkbox"
            checked={!!draft.sumArmour}
            onChange={(e) => setDraft({ ...draft, sumArmour: e.currentTarget.checked })}
          />
          Add gear to base armour and check weapon limits
        </label>
        {draft.sumArmour && <p>Armour with gear · {battlekit(draft).armour || "—"}</p>}
        {battlekit(draft).warnings.map((w) => (
          <p class="warning">{w}</p>
        ))}
        {groupNames.map((k) => (
          <section class={k}>
            <h3>
              {k}
              <span class="rule" />
              <button type="button" onClick={() => update(k, [...draft[k], { Name: "" }])}>
                <Plus />
                Add {singular[k]}
              </button>
            </h3>
            {draft[k].map((row, i) => (
              <div class="inputs item">
                {groups[k].map((name) =>
                  input(
                    name,
                    row[name] || "",
                    (v) =>
                      update(
                        k,
                        draft[k].map((r, j) => (i === j ? { ...row, [name]: v } : r)),
                      ),
                    name === "Name",
                  ),
                )}
                <label class="auto-armour">
                  <input
                    type="checkbox"
                    checked={row.Once === "yes"}
                    onChange={(e) =>
                      update(
                        k,
                        draft[k].map((r, j) =>
                          i === j ? { ...row, Once: e.currentTarget.checked ? "yes" : "no" } : r,
                        ),
                      )
                    }
                  />
                  Once per battle
                </label>
                {k === "equipment" && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        equipment: draft.equipment.filter((_, j) => i !== j),
                        armor: [...draft.armor, row],
                      })
                    }
                  >
                    <Shield />
                    Move to Armor
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    update(
                      k,
                      draft[k].filter((_, j) => i !== j),
                    )
                  }
                >
                  <Trash2 />
                  Remove
                </button>
              </div>
            ))}
          </section>
        ))}
      </fieldset>
    </form>
  )
}

export function Sheet({
  session,
  demo = false,
  onLibrary,
}: {
  session: Session
  demo?: boolean
  onLibrary?: () => void
}) {
  const { mobile, picker } = useMode()
  const { unit, writable, save, close, gm } = session
  const { book, error: catalogError } = useBook(demo)
  const hasCatalog = !!book.catalog.units.length
  const p = unit?.profile
  const [editing, setEditing] = useWindowState<{ original?: Profile; kit?: boolean } | undefined>(
    "sheet-edit",
    undefined,
  )
  const [error, setError] = useState("")
  const write = (op: Change) => {
    setError("")
    void save(op).catch((e) => setError(String(e)))
  }
  const exit = async () => {
    if (!editing || (await ask("Discard profile edits?"))) close()
  }
  return (
    <div class={"sheet " + (mobile ? "mobile " : "")}>
      <header>
        <WindowTitle>
          {editing?.kit ? "Loadout" : editing ? "Edit profile" : "Statblock"}
        </WindowTitle>
        {picker}
        <button class="close" title="Close" aria-label="Close" onClick={exit}>
          <X />
        </button>
      </header>
      <div class="paper" key={editing ? "edit" : "view"}>
        {error && <p role="alert">{error}</p>}
        {catalogError && <p class="warning">{catalogError}</p>}
        {!editing && gm && hasCatalog && (
          <button
            class="assign"
            onClick={() =>
              demo
                ? onLibrary?.()
                : void openManager("library", session.id).catch((e) => setError(String(e)))
            }
          >
            <Users />
            Assign warband member
          </button>
        )}
        {editing?.kit && writable ? (
          <LoadoutEditor
            session={session}
            book={book}
            original={editing.original}
            cancel={() => setEditing(undefined)}
            done={() => {
              setEditing(undefined)
            }}
          />
        ) : editing && writable && gm ? (
          <Editor
            initial={editing.original ?? blank(session.name).profile}
            cancel={() => setEditing(undefined)}
            commit={async (profile) => {
              await save({ profile, previous: editing.original })
              setEditing(undefined)
            }}
          />
        ) : !p ? (
          <div class="empty">
            <Shield size={40} />
            <h2>{session.name}</h2>
            <p>No unit assigned.</p>
            {gm ? (
              <div>
                {hasCatalog && (
                  <button class="primary expand" onClick={() => setEditing({ kit: true })}>
                    Assign from armoury
                  </button>
                )}
                <button class="expand" onClick={() => setEditing({})}>
                  {hasCatalog ? "Manual unit" : "Assign unit"}
                </button>
                {!hasCatalog && (
                  <p class="muted">
                    Publish a catalogue in Skirmish Companion → Armoury to select a template.
                  </p>
                )}
              </div>
            ) : (
              <p>Ask the GM to assign a unit.</p>
            )}
          </div>
        ) : (
          <>
            <div class="identity">
              <div class="row">
                <div>
                  <small>
                    {[p.faction, p.warband].filter(Boolean).join(" / ") || "Independent"}
                  </small>
                  <h2>{p.model || p.unit}</h2>
                </div>
                {writable && p.kit && hasCatalog && (gm || p.kit.revision === book.revision) ? (
                  <button
                    class="edit primary"
                    onClick={() => setEditing({ original: p, kit: true })}
                  >
                    <Pencil />
                    Edit loadout
                  </button>
                ) : gm && !p.kit ? (
                  <button class="edit" onClick={() => setEditing({ original: p })}>
                    <Pencil />
                    Edit
                  </button>
                ) : (
                  <small>
                    <LockKeyhole />
                    {writable ? "Profile locked" : "Read only"}
                  </small>
                )}
              </div>
              <div class="row sub">
                {p.model && <strong>{p.unit}</strong>}
                <span class="cost">
                  <Coins />
                  {p.ducats || "0"} ducats <Star />
                  {p.glory || "0"} glory
                </span>
              </div>
            </div>
            {gm && !p.kit && hasCatalog && (
              <button class="assign" onClick={() => setEditing({ original: p, kit: true })}>
                <BookOpen />
                Assign from armoury
              </button>
            )}
            {p.kit && p.kit.revision !== book.revision && (
              <p class="warning">
                Saved profile · GM review required before player loadout changes.
              </p>
            )}
            <Status
              court={unit.profile.faction.startsWith("Court of the Seven")}
              state={unit.state}
              write={writable ? write : undefined}
            />
            {unit.state.condition === "Down" && <DownEffects />}
            <BattleUses profile={p} state={unit.state} write={writable ? write : undefined} />
            {unit.state.wheel && (
              <p class="hint">
                Wheel occupied · Down becomes a Minor Hit (+1 Blood). First OOA clears all Blood and
                restores Armour, Negate Shrapnel and Tough.
              </p>
            )}
            <ProfileView
              occupied={unit.state.wheel}
              profile={wheelProfile(p, unit.state)}
              offers={p.kit?.revision === book.revision ? book.catalog.items : undefined}
            />
            {!writable && (
              <p class="hint">
                To edit, select Statblock in the token menu. If missing, ask the GM to check
                character permissions.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

async function openManager(view = "manager", target?: string) {
  const id = ns + "/" + view
  const url = new URL("index.html", location.href)
  url.searchParams.set("view", view)
  if (target) url.searchParams.set("target", target)
  const [screen, alreadyOpen] = await Promise.all([viewport(), isOpen(id)])
  if (alreadyOpen) {
    await OBR.notification.show("This window is already open. Close it before opening another.")
    return
  }
  await openWindow(url, screen)
}
const tools = [
  {
    id: "battle",
    title: "Battle Manager",
    note: "Terrain, turns, requests and dice",
    Icon: Swords,
  },
  { id: "library", title: "Warbands", note: "Build a roster or use a template", Icon: Users },
  { id: "manager", title: "Armoury", note: "Browse units and equipment", Icon: Shield },
]
const lessons = [
  [
    "Set up the armoury",
    "The GM opens Armoury → Import JSON, picks the catalogue and selects Publish. One catalogue is shared per scene. Export your edits before replacing it.",
  ],
  [
    "Choose a warband",
    "Open Warbands → Templates → Starter warbands. Pick a faction, then name your private copy. You can also build a roster under Private. Use Share to scene when everyone may see it.",
  ],
  [
    "Link a token",
    "The GM places a Character token, opens Statblock → Assign warband member and chooses a member from Scene. Link each model once. Grant native edit access to its player.",
  ],
  [
    "Read or edit a card",
    "Open Statblock to change markers, condition and loadout. View Statblock opens a visible model for reading. If Statblock is missing, ask the GM to check token permissions.",
  ],
  [
    "Prepare terrain",
    "In Battle Manager → Terrain the GM creates profiles. Open Terrain Card on a Prop to assign one. Match letters to your PNG. Set overlays to Selected or All to see measurements in inches.",
  ],
  [
    "Start a battle",
    "The GM uses Battle Manager → Add warband, picks a faction and selects units. Start a model solo or start both fireteam partners. Finish marks them activated. Reset activated is separate from Next turn.",
  ],
  [
    "Ask for a reaction",
    "Open Battle Manager together once per battle. New request sends a question to selected players and the GM. Return in the same browser profile. Agree, Disagree or Reply, then the sender or GM can Resolve.",
  ],
  [
    "Roll dice",
    "Success and Injury keep two dice, Bloodbath keeps three. Positive dice keep the highest results, negative dice the lowest. Shared rolls are visible to everyone until End battle. Apply the result manually.",
  ],
]
export function Panel() {
  const { mobile, picker } = useMode()
  const [tutorial, show] = useState(false)
  const [topic, select] = useState(0)
  return (
    <div class={"panel " + (mobile ? "mobile" : "")}>
      <header>
        <img src="./crest.svg" width="26" alt="" />
        Skirmish Companion{picker}
      </header>
      <div class="panel-nav" role="group" aria-label="Panel view">
        <button aria-pressed={!tutorial} onClick={() => show(false)}>
          <LayoutGrid />
          Tools
        </button>
        <button aria-pressed={tutorial} onClick={() => show(true)}>
          <BookOpen />
          Tutorial
        </button>
      </div>
      <div class="paper" key={String(tutorial)}>
        {tutorial ? (
          <div class="lessons">
            {lessons.map(([title, copy], i) => (
              <section key={title}>
                <button
                  aria-expanded={topic === i}
                  onClick={(e) => {
                    select(topic === i ? -1 : i)
                    const row = e.currentTarget.parentElement
                    requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }))
                  }}
                >
                  <span>{i + 1}</span>
                  {title}
                  <ChevronDown />
                </button>
                {topic === i && <p>{copy}</p>}
              </section>
            ))}
          </div>
        ) : (
          <div class="launchers">
            {tools.map(({ id, title, note, Icon }) => (
              <button
                key={id}
                aria-label={title}
                onClick={() =>
                  void openManager(id).catch((e) => OBR.notification.show(String(e), "ERROR"))
                }
              >
                <Icon />
                <span>
                  {title}
                  <span>{note}</span>
                </span>
                <ChevronRight />
              </button>
            ))}
            <p>
              <BookOpen />
              Open a character’s menu for its Statblock.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
