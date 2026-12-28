import { offerNote, powerLabel, powerCategory, isPower, rosterPowerLimit } from "./goetic.ts"
import { modifierFields, modifierLabels } from "./modifiers.ts"
import { useWindowState } from "./move.tsx"
import type { Member } from "./roster.ts"
import { ask } from "./dialog.ts"
import { useState } from "preact/hooks"
import { Check, ChevronDown, LockKeyhole, Plus, Search, Trash2 } from "lucide-preact"
import {
  categories,
  listNames,
  choiceConflict,
  compose,
  price,
  reason,
  settingsFor,
  split,
  type Published,
  type Offer,
  type Template,
  type Settings,
} from "./armoury.ts"
import { fields, stats, type Profile } from "./model.ts"
import type { Session } from "./owl.ts"

export function Select({
  label,
  value,
  choices,
  wrap,
  set,
}: {
  label: string
  value: string
  choices: string[][]
  wrap?: boolean
  set: (s: string) => void
}) {
  return (
    <label class="picker">
      <span>{label}</span>
      <div class={wrap ? "select wrap-choice" : "select"}>
        {wrap && (
          <span aria-hidden="true">{choices.find(([id]) => id === value)?.[1] ?? value}</span>
        )}
        <select aria-label={label} value={value} onChange={(e) => set(e.currentTarget.value)}>
          {choices.map(([id, text]) => (
            <option value={id}>{text}</option>
          ))}
        </select>
        <ChevronDown />
      </div>
    </label>
  )
}
export function SearchBox({ value, set }: { value: string; set: (s: string) => void }) {
  return (
    <label class="search">
      <Search />
      <input
        type="search"
        aria-label="Search"
        placeholder="Search name or keyword"
        value={value}
        onInput={(e) => set(e.currentTarget.value)}
      />
    </label>
  )
}
// Campaign offers keep their original price category but can also be found by gear type.
export function matchesCategory(o: Offer, category: string) {
  if (category === powerCategory) return isPower(o) || o.type === "Pledge"
  if (!category || o.category === category) return true
  if (o.category !== "Glory Items") return false
  if (o.type === "Grenade") return category === "Grenades"
  if (o.type === "Armour" || o.type === "Shield") return category === "Armor"
  if (o.range === "Melee") return category === "Melee Weapons"
  return category === "Equipment"
}
export function matches(o: Offer | Template, q: string, listTitle = "") {
  if (!q.trim()) return true
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .replaceAll("armour", "armor")
      .replace(/[^a-z0-9]+/g, "")
  const extra =
    "category" in o ? [o.category, o.type, o.note, o.list, o.grantKeywords] : [o.faction, o.variant]
  const haystack = normalize([o.name, o.keywords, listTitle, ...extra].join(" "))
  return q
    .trim()
    .split(/\s+/)
    .every((word) => haystack.includes(normalize(word)))
}
export function ModifierNotes({ profile }: { profile: Profile }) {
  if (!profile.modifierNotes?.length) return null
  return (
    <details class="modifier-notes">
      <summary>Profile changes · {profile.modifierNotes.length}</summary>
      {profile.modifierNotes.map((line) => (
        <div>{line}</div>
      ))}
    </details>
  )
}
export function OfferInfo({ o, faction }: { o: Offer; faction?: string }) {
  const power = faction && isPower(o)
  return (
    <div class="offer-copy">
      <strong>{o.name}</strong>
      <span>
        {[
          o.category === "Glory Items" ? "Glory Items" : undefined,
          power
            ? powerLabel(o, faction)
            : o.type || (o.category === "Glory Items" ? "" : o.category),
          o.range,
          o.dice,
          o.injury,
          o.armourModifier && "Armour " + o.armourModifier,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
      {o.keywords && <em>{o.keywords}</em>}
      {modifierFields
        .filter((k) => o[k])
        .map((k) => (
          <span class="modifier-label">
            {modifierLabels[k].split(" (")[0]} · {o[k]}
          </span>
        ))}
      {o.note && <span class="restriction">{power ? offerNote(o) : o.note}</span>}
      {o.description && (
        <details>
          <summary>Details</summary>
          {o.description}
        </details>
      )}
    </div>
  )
}
function Amount({ label, value, set }: { label: string; value: number; set: (n: number) => void }) {
  return (
    <label>
      {label}
      <input
        type="number"
        step="1"
        value={value}
        onChange={(e) => set(Number(e.currentTarget.value))}
      />
    </label>
  )
}

export function LoadoutEditor({
  session,
  roster,
  book,
  original,
  cancel,
  done,
}: {
  session?: Session
  roster?: {
    list: string
    campaign: boolean
    member?: Member
    otherModels: string[]
    otherItems: string[]
    save: (m: Member) => void
  }
  book: Published
  original?: Profile
  cancel: () => void
  done: () => void
}) {
  const gm = !!session?.gm
  const editing = roster?.member
  const source = book.catalog.units.find(
    (u) => u.id === editing?.template && u.list === roster?.list,
  )
  const [name, rename] = useWindowState("loadout-name", editing?.name ?? "")
  const old = original?.kit
  const [start] = useWindowState("loadout-start", book.revision)
  const [config, configure] = useWindowState<Settings | undefined>(
    "loadout-config",
    source ? { ...settingsFor(source), campaign: roster?.campaign } : old?.settings,
  )
  const [ids, choose] = useWindowState("loadout-ids", editing?.items ?? old?.ids ?? [])
  const [category, filter] = useWindowState("loadout-category", "")
  const [q, search] = useWindowState("loadout-q", "")
  const [all, show] = useWindowState("loadout-all", false)
  const [error, fail] = useState("")
  const [busy, wait] = useState(false)
  const c = book.catalog
  const unit = c.units.find((u) => u.id === config?.template)
  const [list, setList] = useWindowState("loadout-list", roster?.list ?? unit?.list ?? "")
  const lists = listNames(c)
  const stale = old && old.revision !== book.revision
  const profileChanged = JSON.stringify(session?.unit?.profile) !== JSON.stringify(original)
  const reset = (id: string) => {
    const t = c.units.find((u) => u.id === id)
    if (t && config && t.carryFrom === config.template) {
      configure({ ...config, template: t.id })
    } else {
      configure(
        t
          ? { ...settingsFor(t, original), ...(roster ? { campaign: roster.campaign } : {}) }
          : undefined,
      )
      choose([])
    }
    fail("")
    filter("")
    search("")
  }
  if (start !== book.revision || !book.revision || (!gm && stale))
    return (
      <div class="kit">
        <button onClick={cancel}>Back</button>
        <p role="alert">Armoury changed. Reopen this window or ask the GM to review the unit.</p>
      </div>
    )
  let preview: ReturnType<typeof compose> | undefined,
    problem = ""
  if (unit && config)
    try {
      preview = compose(book, config, ids, gm, old)
    } catch (e) {
      problem = e instanceof Error ? e.message : String(e)
    }
  const byId = new Map(c.items.map((o) => [o.id, o]))
  const available = ids.map((id) => byId.get(id)).filter((o): o is Offer => !!o)
  const matching = c.items.filter(
    (o) =>
      unit &&
      matchesCategory(o, category) &&
      (category !== powerCategory || o.list === unit.list) &&
      matches(o, q, lists.get(o.list)),
  )
  const offers = matching.filter((o) => unit && (all || !reason(o, unit, ids, config?.campaign)))
  const notices = problem ? [problem] : [...(preview?.warnings ?? [])]
  const fixedIds = preview ? preview.fixed.map((o) => o.id) : unit ? split(unit.fixed) : []
  const warlock =
    unit && ["gre", "hl-avarice"].includes(list) && [list + "s9", list + "s9d"].includes(unit.id)
  const first = warlock && c.units.find((u) => u.id === list + "s9d")
  const next = warlock && c.units.find((u) => u.id === list + "s9")
  const suggested = roster?.otherModels.includes(list + "s9d") ? next : first
  const powerOffers = unit
    ? c.items.filter(
        (o) => o.list === unit.list && isPower(o) && (!o.units || split(o.units).includes(unit.id)),
      )
    : []
  const hasPowers = !!powerOffers.length || !!preview?.profile.abilities.some((a) => a.Goetic)
  const usage = (o: Offer) => roster && rosterPowerLimit(o, roster.otherItems, ids)
  if (roster && preview)
    for (const o of available) {
      const limit = usage(o)
      if (limit && limit.used > limit.max)
        notices.push(o.name + " · " + limit.used + " in roster, limit " + limit.max + ".")
    }
  const update = (patch: Partial<Settings>) => config && configure({ ...config, ...patch })
  async function save() {
    if (!config || busy || !preview) return
    if (
      gm &&
      original &&
      (!old || old.settings.template !== config.template || stale) &&
      !(await ask(
        "Replace the previous profile and its equipment with this preview? Battle markers are preserved.",
      ))
    )
      return
    wait(true)
    fail("")
    try {
      if (roster) {
        roster.save({
          id: editing?.id ?? crypto.randomUUID(),
          name: name.trim() || preview.profile.unit,
          template: config.template,
          items: ids,
          fielded: editing?.fielded ?? true,
        })
      } else
        await session!.save({
          select: ids,
          previous: original,
          revision: start,
          ...(gm ? { settings: config } : {}),
        })
      done()
    } catch (e) {
      fail(String(e))
      wait(false)
    }
  }
  return (
    <div class="editor kit" aria-busy={busy}>
      <div class="form-actions">
        <div class="total">
          <small>Total</small>
          {preview ? price(preview.cost) : "—"}
          {preview && <span class="live-armour">Armour {preview.armour || "—"}</span>}
        </div>
        <button disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button class="primary" disabled={!preview || busy || profileChanged} onClick={save}>
          <Check />
          {roster ? "Keep model" : "Save loadout"}
        </button>
        {notices.length > 0 && (
          <div role="status" class="kit-alert">
            <div>{notices[0]}</div>
            {notices.length > 1 && (
              <details>
                <summary>{notices.length - 1} more</summary>
                {notices.slice(1).map((w) => (
                  <p>{w}</p>
                ))}
              </details>
            )}
          </div>
        )}
      </div>
      {profileChanged && (
        <p role="alert">
          Profile changed elsewhere. Cancel and reopen to review the latest values.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {(gm || roster) && (
          <>
            {original && (!old || stale) && (
              <p class="warning">
                Review before replacing {original.model || original.unit} ({original.ducats || 0} D
                · {original.glory || 0} G).{" "}
                {stale
                  ? "This catalogue has changed. Check current prices and equipment."
                  : "Manual entries are not carried over."}
              </p>
            )}
            <div class="inputs filters">
              {roster ? (
                <label>
                  Model name
                  <input
                    maxLength={100}
                    value={name}
                    placeholder={unit?.name ?? "Optional"}
                    onInput={(e) => rename(e.currentTarget.value)}
                  />
                </label>
              ) : (
                <Select
                  wrap
                  label="Faction / list"
                  value={list}
                  set={(v) => {
                    setList(v)
                    reset("")
                  }}
                  choices={[["", "Choose list"], ...lists]}
                />
              )}
              <Select
                label="Unit type"
                value={unit?.id ?? ""}
                set={reset}
                choices={[
                  ["", "Choose unit"],
                  ...c.units
                    .filter((u) => u.list === list)
                    .map((u) => [u.id, u.name + " · " + price(u)]),
                ]}
              />
            </div>
          </>
        )}
        {unit && config && (
          <>
            <div class="kit-base">
              <div class="row">
                <strong>{preview?.profile.unit ?? unit.name}</strong>
                <b>{price(unit)}</b>
              </div>
              <div>
                {stats.map((s) => (
                  <span class="stat-line">
                    {fields[s]}{" "}
                    <b>
                      {(s === "armour" ? preview?.armour : preview?.profile[s]) || unit[s] || "—"}
                    </b>{" "}
                  </span>
                ))}
              </div>
              {preview && preview.checks.length > 0 && (
                <div class="selection-limits">
                  {preview.checks.map((r) => (
                    <span class={r.warning ? "over-limit" : ""}>
                      {r.label} · {r.value}
                      {r.unit}
                      {r.min !== undefined ? " / min " + r.min + r.unit : ""}
                      {r.max !== undefined ? " / max " + r.max + r.unit : ""}
                    </span>
                  ))}
                </div>
              )}
              {preview && <ModifierNotes profile={preview.profile} />}
              {preview?.breakdown && <p>{preview.breakdown}</p>}
              {unit.note && <p>{unit.note}</p>}
              {roster && suggested && suggested.id !== unit.id && (
                <p class="warning">
                  Check recruitment order · expected {suggested.name} ({price(suggested)}). Keep the
                  original price after campaign losses.
                </p>
              )}
              {unit.list === "pap" && (
                <p>One free Crucifix at recruitment. A replacement costs 3 G.</p>
              )}
              {unit.name.includes("Yeom") &&
                c.items.some(
                  (o) =>
                    o.list === unit.list &&
                    o.note?.includes("Recruitment only") &&
                    split(o.units).includes(unit.id),
                ) && <p>Choose the 5 D rifle when recruiting. A later purchase costs 10 D.</p>}
            </div>
            {gm && (
              <details class="tune" open={!original}>
                <summary>Identity & GM adjustments</summary>
                <label class="all">
                  <input
                    type="checkbox"
                    checked={!!config.campaign}
                    onChange={(e) => update({ campaign: e.currentTarget.checked })}
                  />
                  Allow campaign items
                </label>
                <div class="inputs">
                  <label>
                    Model name
                    <input
                      value={config.model}
                      onInput={(e) => update({ model: e.currentTarget.value })}
                    />
                  </label>
                  <label>
                    Warband
                    <input
                      value={config.warband}
                      onInput={(e) => update({ warband: e.currentTarget.value })}
                    />
                  </label>
                  <label>
                    Final armour override
                    <input
                      placeholder="Auto"
                      value={config.finalArmour ?? ""}
                      onInput={(e) => update({ finalArmour: e.currentTarget.value || undefined })}
                    />
                  </label>
                  <label class="all">
                    <input
                      type="checkbox"
                      checked={config.keywordOverride !== undefined}
                      onChange={(e) =>
                        update({
                          keywordOverride: e.currentTarget.checked
                            ? (preview?.profile.keywords.map((k) => k.Name).join(", ") ??
                              unit.keywords)
                            : undefined,
                        })
                      }
                    />
                    Override model keywords
                  </label>
                  {config.keywordOverride !== undefined && (
                    <label>
                      Final keywords
                      <input
                        value={config.keywordOverride}
                        onInput={(e) => update({ keywordOverride: e.currentTarget.value })}
                      />
                    </label>
                  )}
                  {stats.map((s) => (
                    <label>
                      {s === "armour" ? "Base armour" : fields[s]}
                      <input
                        placeholder={preview?.profile[s] || unit[s] || "—"}
                        value={config.stats[s] ?? ""}
                        onInput={(e) => {
                          const next = { ...config.stats }
                          if (e.currentTarget.value) next[s] = e.currentTarget.value
                          else delete next[s]
                          update({ stats: next })
                        }}
                      />
                    </label>
                  ))}
                  {(["ducats", "glory"] as const).map((k) => (
                    <Amount
                      label={"Adjust " + k}
                      value={config.adjustments[k]}
                      set={(n) => update({ adjustments: { ...config.adjustments, [k]: n } })}
                    />
                  ))}
                </div>
              </details>
            )}
            <h3>
              Equipped <span class="rule" />
              {ids.length + fixedIds.length}
            </h3>
            {fixedIds.map((id) => {
              const o = byId.get(id)
              return (
                <div class="pick">
                  <LockKeyhole />
                  <div class="grow">
                    {o?.name}
                    {o && isPower(o) && (
                      <div class="power-label">{powerLabel(o, unit.faction)}</div>
                    )}
                  </div>
                  <em>Included</em>
                </div>
              )
            })}
            {!ids.length && !unit.fixed && <p class="muted">Choose items below.</p>}
            {ids.map((id, i) => {
              const o = byId.get(id),
                cost = config.prices[id] ?? o
              return (
                <div class="pick" key={i + id}>
                  <div class="grow">
                    <b>{o?.name ?? id}</b>
                    {o && isPower(o) && (
                      <div class="power-label">{powerLabel(o, unit.faction)}</div>
                    )}
                    {o?.note && <div class="muted">{offerNote(o)}</div>}
                    {o && cost && gm && (
                      <details>
                        <summary>Unit price</summary>
                        {o.unpriced && !config.prices[id] && (
                          <button
                            onClick={() =>
                              update({
                                prices: { ...config.prices, [id]: { ducats: 0, glory: 0 } },
                              })
                            }
                          >
                            Confirm free
                          </button>
                        )}
                        {config.prices[id] && (
                          <button
                            onClick={() => {
                              const prices = { ...config.prices }
                              delete prices[id]
                              update({ prices })
                            }}
                          >
                            Reset price
                          </button>
                        )}
                        <div class="inputs">
                          {(["ducats", "glory"] as const).map((k) => (
                            <Amount
                              label={k}
                              value={cost[k]}
                              set={(n) =>
                                update({
                                  prices: {
                                    ...config.prices,
                                    [id]: { ducats: cost.ducats, glory: cost.glory, [k]: n },
                                  },
                                })
                              }
                            />
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                  <span>
                    {o?.unpriced && !config.prices[id]
                      ? "Set price"
                      : cost
                        ? price(cost)
                        : "Unavailable"}
                  </span>
                  <button
                    aria-label={"Remove " + (o?.name ?? id)}
                    onClick={() => choose(ids.filter((_, n) => n !== i))}
                  >
                    <Trash2 />
                  </button>
                </div>
              )
            })}

            <h3>
              Armoury <span class="rule" />
              <small>{offers.length} options</small>
            </h3>
            {hasPowers && (
              <div class="power-filter">
                {powerOffers.length > 0 && (
                  <button
                    aria-pressed={category === powerCategory}
                    onClick={() => {
                      filter(category === powerCategory ? "" : powerCategory)
                      search("")
                      show(false)
                    }}
                  >
                    Goetic Powers
                  </button>
                )}
                {preview?.checks
                  .filter((r) => r.label === "Purchased Goetic Powers" && r.max !== undefined)
                  .map((r) => (
                    <b>
                      {r.value} / {r.max} purchased
                    </b>
                  ))}
                {powerOffers.length === 0 && <span>Fixed powers only</span>}
                {category === powerCategory && config.campaign && (
                  <p>
                    Quartermaster · allow 1 Glory per model learning powers, unless exempt. Track
                    this separately.
                  </p>
                )}
              </div>
            )}
            <div class="filters inputs">
              <SearchBox value={q} set={search} />
              <Select
                label="Category"
                value={category}
                set={filter}
                choices={[
                  ["", "All categories"],
                  ...(hasPowers || category === powerCategory
                    ? [[powerCategory, powerCategory]]
                    : []),
                  ...categories.map((t) => [t, t]),
                ]}
              />
            </div>
            <label class="all">
              <input
                type="checkbox"
                checked={all}
                onChange={(e) => show(e.currentTarget.checked)}
              />
              {category === powerCategory ? "Show all powers for this list" : "Show all items"}
            </label>
            {!all && matching.length > offers.length && (
              <button class="hidden-offers" onClick={() => show(true)}>
                Show {matching.length - offers.length} hidden{" "}
                {matching.length - offers.length === 1 ? "match" : "matches"} and reasons
              </button>
            )}
            {!offers.length && (
              <p class="muted">
                {matching.length
                  ? "No eligible items match these filters."
                  : "No matching equipment."}
              </p>
            )}
            {offers.map((o) => {
              const restriction = reason(o, unit, ids, config?.campaign)
              const limit = usage(o)
              const block =
                choiceConflict(o, available) ||
                (restriction === "Fixed equipment" || (!gm && restriction) ? restriction : "")
              return (
                <article class="offer" key={o.id}>
                  <div>
                    {all && (
                      <small>
                        {lists.get(o.list) ?? (o.list === "core" ? "Core equipment" : o.list)}
                      </small>
                    )}
                    <OfferInfo o={o} faction={unit.faction} />
                    {limit && (
                      <b class={"power-label" + (limit.used >= limit.max ? " full" : "")}>
                        Roster · {limit.used} / {limit.max}
                      </b>
                    )}
                  </div>
                  <div class="offer-price">
                    <b>
                      {o.unpriced && !config.prices[o.id]
                        ? "Unpriced"
                        : price(config.prices[o.id] ?? o)}
                    </b>
                    <button
                      aria-label={"Add " + o.name}
                      disabled={!!block}
                      onClick={() => choose([...ids, o.id])}
                    >
                      <Plus />
                      Add
                    </button>
                  </div>
                  {(restriction || block) && (
                    <em>
                      {block || restriction}
                      {!block && " · GM exception"}
                      {(o.anyOf || o.requires) &&
                        " · " +
                          split(o.anyOf || o.requires)
                            .map((v) => byId.get(v)?.name)
                            .join(", ")}
                    </em>
                  )}
                </article>
              )
            })}
          </>
        )}
      </fieldset>
    </div>
  )
}
