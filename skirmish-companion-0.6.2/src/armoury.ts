import { powerLabel, blockedPower } from "./goetic.ts"
import { modelLimits, validateLimits, type Limit } from "./limits.ts"
import { applyModifiers, validateModifiers, type Modifiers } from "./modifiers.ts"
import { battlekit } from "./battlekit.ts"
import {
  check,
  checkCost,
  split,
  object,
  str,
  validId,
  validateKit,
  type Cost,
  type Settings,
  type Loadout,
} from "./loadout-schema.ts"
export { check, split, type Settings } from "./loadout-schema.ts"
import { blank, change, stats, type Unit, type Profile, type Change } from "./model.ts"

export const categories = [
  "Ranged Weapons",
  "Melee Weapons",
  "Grenades",
  "Armor",
  "Equipment",
  "Glory Items",
  "Unit Upgrades",
  "Faction Abilities & Spells",
] as const
export type Category = (typeof categories)[number]
export const effects = [
  "",
  "Legionnaire · Melee",
  "Legionnaire · Ranged",
  "Strong",
  "Strong · 32mm",
] as const
type RecordBase = Cost & { id: string; name: string; list: string; keywords: string }
export type Offer = RecordBase &
  Modifiers & {
    category: Category
    description: string
    type?: string
    range?: string
    dice?: string
    injury?: string
    units?: string
    requires?: string
    anyOf?: string
    campaign?: boolean
    conflicts?: string
    group?: string
    note?: string
    once?: boolean
    replacesArmour?: boolean
    fixedOnly?: boolean
    unpriced?: boolean
    inProfile?: boolean
    freeSlot?: boolean
    noShield?: boolean
    armourModifier?: string
    unique?: boolean
    effect?: (typeof effects)[number]
  }
export type Template = RecordBase &
  Record<(typeof stats)[number], string> & {
    faction: string
    variant: string
    carryFrom?: string
    ignoreFieldStrength?: boolean
    fixed: string
    abilities: string
    note: string
  }
export interface Catalog {
  limits?: Limit[]
  version: 1
  name: string
  items: Offer[]
  units: Template[]
  glossary: Record<string, string>
}
export type Published = { revision: string; catalog: Catalog }
export type Selection = {
  select: string[]
  revision: string
  settings?: Settings
  previous?: Profile
}
export type Operation = Change | Selection
export const empty: Catalog = {
  version: 1,
  name: "New armoury",
  units: [],
  items: [],
  glossary: {},
}
export const zero = { ducats: 0, glory: 0 }
export const price = (c: Cost) =>
  [c.ducats && c.ducats + " D", c.glory && c.glory + " G"].filter(Boolean).join(" · ") || "0 D"
export const catalogByteLimit = 2_000_000
export function checkCatalogSize(text: string) {
  check(new TextEncoder().encode(text).byteLength <= catalogByteLimit, "Catalogue exceeds 2 MB.")
}
export function parseCatalog(text: string) {
  checkCatalogSize(text)
  return validate(JSON.parse(text))
}
export function validate(data: unknown): Catalog {
  const c = data as Catalog
  check(
    object(c) &&
      c.version === 1 &&
      str(c.name) &&
      c.name.trim() &&
      Array.isArray(c.units) &&
      Array.isArray(c.items) &&
      object(c.glossary),
    "Invalid armoury. Expected a version 1 catalogue.",
  )
  check(
    c.units.length + c.items.length <= 3000 &&
      Object.entries(c.glossary).every(([k, v]) => k.trim() && !(k in Object.prototype) && str(v)),
    "Invalid glossary or catalogue too large.",
  )
  const ids = new Set<string>()
  const lists = new Map<string, string>()
  for (const entry of [...c.items, ...c.units]) {
    check(
      object(entry) &&
        validId(entry.id) &&
        !ids.has(entry.id) &&
        str(entry.name) &&
        entry.name.trim() &&
        validId(entry.list) &&
        str(entry.keywords),
      "Invalid name, list or duplicate ID: " + entry?.id,
    )
    checkCost(entry)
    ids.add(entry.id)
  }
  const units = new Set(c.units.map((u) => u.id)),
    items = new Set(c.items.map((o) => o.id))
  for (const u of c.units) {
    check(
      !("category" in u) &&
        (u.ignoreFieldStrength === undefined || typeof u.ignoreFieldStrength === "boolean") &&
        [...stats, "faction", "variant", "note", "fixed", "abilities"].every((k) =>
          str(u[k as keyof Template]),
        ) &&
        u.faction.trim(),
      "Invalid unit: " + u.id,
    )
    const list = u.faction + " / " + u.variant
    check(
      !lists.has(u.list) || lists.get(u.list) === list,
      "Conflicting faction or variant for list " + u.list,
    )
    lists.set(u.list, list)
    check(
      u.carryFrom === undefined ||
        u.carryFrom === "" ||
        c.units.some(
          (source) => source.id === u.carryFrom && source.list === u.list && source.id !== u.id,
        ),
      "Invalid loadout source on " + u.name,
    )
    check(
      split(u.fixed).every((i) => items.has(i)),
      "Missing fixed item on " + u.name,
    )
  }
  for (const o of c.items) {
    validateModifiers(o)
    check(
      categories.includes(o.category) &&
        str(o.description) &&
        (o.effect === undefined || effects.includes(o.effect)) &&
        [
          o.type,
          o.range,
          o.dice,
          o.injury,
          o.armourModifier,
          o.units,
          o.requires,
          o.anyOf,
          o.conflicts,
          o.group,
          o.note,
        ].every((v) => v === undefined || str(v)) &&
        [
          o.once,
          o.replacesArmour,
          o.fixedOnly,
          o.unique,
          o.campaign,
          o.unpriced,
          o.inProfile,
          o.freeSlot,
          o.noShield,
        ].every((v) => v === undefined || typeof v === "boolean"),
      "Invalid item: " + o.id,
    )
    check(
      split(o.units).every((id) => units.has(id)) &&
        [...split(o.requires), ...split(o.anyOf), ...split(o.conflicts)].every(
          (id) => items.has(id) && id !== o.id,
        ),
      "Unknown reference on " + o.name,
    )
  }
  validateLimits(c)
  return c
}
export function settingsFor(u: Template, p?: Profile): Settings {
  return {
    template: u.id,
    model: p?.model ?? "",
    warband: p?.warband ?? "",
    adjustments: { ...zero },
    stats: p?.modelHeight ? { modelHeight: p.modelHeight } : {},
    prices: {},
  }
}
export function reason(o: Offer, u: Template, ids: string[], campaign = false) {
  if (o.fixedOnly || split(u.fixed).includes(o.id)) return "Fixed equipment"
  if (o.unpriced) return "No listed price · GM price required"
  if (o.list !== u.list) return "Different faction or list"
  if (o.units && split(o.units).length && !split(o.units).includes(u.id))
    return "Other unit types only"
  if (o.campaign && !campaign) return "Campaign access required"
  if (
    o.anyOf &&
    split(o.anyOf).length &&
    !split(o.anyOf).some((id) => ids.includes(id) || split(u.fixed).includes(id))
  )
    return "Missing prerequisite"
  if (!split(o.requires).every((id) => ids.includes(id) || split(u.fixed).includes(id)))
    return "Missing prerequisite"
  return ""
}
export function choiceConflict(o: Offer, chosen: Offer[]) {
  if (o.unique && chosen.some((i) => i.id === o.id)) return "Already equipped"
  if (o.group && chosen.some((i) => i.group === o.group)) return "Choose one option"
  return ""
}
// Published snapshots and GM edits replace the array. Share its index across roster rows.
const indices = new WeakMap<Offer[], Map<string, Offer>>()
function indexOffers(rows: Offer[]) {
  let index = indices.get(rows)
  if (!index || index.size !== rows.length) {
    index = new Map(rows.map((o) => [o.id, o]))
    indices.set(rows, index)
  }
  return index
}
export function compose(
  book: Published,
  settings: Settings,
  ids: string[],
  gm: boolean,
  previous?: Loadout,
) {
  const { revision, catalog: c } = book
  const kit = { revision, settings, ids }
  validateKit(kit)
  const u = c.units.find((t) => t.id === settings.template)
  check(u, "Select an available unit first.")
  const items = indexOffers(c.items)
  const find = (id: string) => {
    const item = items.get(id)
    check(item, "Missing item: " + id)
    return item
  }
  const fixed = split(u.fixed).map(find)
  const chosen = ids.map(find)
  const warnings = new Set<string>()
  const original = [...(previous?.ids ?? [])]
  for (const [i, o] of chosen.entries()) {
    check(!o.fixedOnly && !fixed.includes(o), o.name + " is fixed equipment.")
    check(!o.unpriced || !!settings.prices[o.id], o.name + " · Set a GM unit price before saving.")
    const conflict = choiceConflict(o, chosen.slice(0, i))
    check(!conflict, conflict)
    const error = reason(o, u, ids, settings.campaign)
    const index = original.indexOf(o.id)
    if (error) {
      check(
        gm || (index >= 0 && error !== "Missing prerequisite"),
        o.name +
          " · " +
          error +
          (error === "Missing prerequisite"
            ? ". Restore the prerequisite or remove this item."
            : ""),
      )
      warnings.add(o.name + " · " + (o.unpriced ? "GM price applied" : error))
    }
    if (index >= 0) original.splice(index, 1)
  }
  const replacement = chosen.find((o) => o.replacesArmour && o.type === "Armour")
  const effectiveFixed = replacement ? fixed.filter((o) => o.type !== "Armour") : fixed
  const all = [...effectiveFixed, ...chosen]
  const pairs = new Set<string>()
  for (const o of all)
    for (const id of split(o.conflicts)) {
      const pair = [o.id, id].sort().join("/")
      if (all.includes(find(id)) && !pairs.has(pair)) {
        pairs.add(pair)
        warnings.add(o.name + " conflicts with " + find(id).name)
      }
    }
  if (all.filter((o) => o.note?.includes("Headgear")).length > 1)
    warnings.add("Multiple pieces of headgear.")
  const profile = blank(u.name).profile
  Object.assign(profile, {
    kit,
    model: settings.model,
    warband: settings.warband,
    faction: [u.faction, u.variant].filter(Boolean).join(" / "),
  })
  for (const k of stats) profile[k] = settings.stats[k] ?? u[k]
  const explain = (name: string) => (Object.hasOwn(c.glossary, name) ? c.glossary[name] : "")
  profile.abilities = u.abilities
    .split("\n")
    .filter((x) => x.trim())
    .map((line) => {
      const [name, ...rest] = line.split("|")
      const once = name.trim().startsWith("*")
      return {
        Name: name.trim().replace(/^\*\s*/, ""),
        Description: rest.join("|").trim(),
        ...(once ? { Once: "yes" } : {}),
      }
    })
  const keys = applyModifiers(profile, u, all, settings, warnings)
  if (replacement && settings.stats.armour === undefined) {
    profile.armour = "0"
    profile.modifierNotes = [
      ...(profile.modifierNotes ?? []),
      replacement.name + " replaces innate armour.",
    ]
  }
  const cost = {
    ducats: u.ducats + settings.adjustments.ducats,
    glory: u.glory + settings.adjustments.glory,
  }
  let kitDucats = 0
  const tagged = new Set<string>()
  for (const o of all) {
    const included = fixed.includes(o)
    const amount = included ? zero : (settings.prices[o.id] ?? o)
    if (o.category !== "Faction Abilities & Spells" && o.category !== "Unit Upgrades")
      kitDucats += amount.ducats
    cost.ducats += amount.ducats
    cost.glory += amount.glory
    if (o.effect?.startsWith("Legionnaire")) {
      profile.unit = "Heretic Legionnaire"
    }
    for (const k of split(o.keywords)) if (explain(k)) tagged.add(k)
    const row = {
      Name: o.name,
      ...(o.once ? { Once: "yes" } : {}),
      ...(o.once || split(o.keywords).some((k) => k.toUpperCase() === "CONSUMABLE")
        ? { Source: o.id }
        : {}),
      Keywords: o.keywords,
      Description: o.description,
      "Values / costs": included ? "Included" : price(amount),
    }
    if (o.category === "Armor" || o.type === "Armour" || o.type === "Shield")
      profile.armor.push({
        ...row,
        "Injury modifier": o.armourModifier || o.injury || "",
        Kind: o.type ?? "",
        Combo: o.note?.includes("Shield Combo") ? "yes" : "no",
        ...(o.inProfile !== undefined ? { InProfile: o.inProfile ? "yes" : "no" } : {}),
        ...(o.noShield !== undefined ? { NoShield: o.noShield ? "yes" : "no" } : {}),
      })
    else if (categories.slice(0, 3).includes(o.category) || o.range)
      profile.weapons.push({
        ...row,
        Type: o.type || o.category,
        Category: o.category,
        Combo: o.note?.includes("Shield Combo") ? "yes" : "no",
        ...(o.freeSlot !== undefined ? { FreeSlot: o.freeSlot ? "yes" : "no" } : {}),
        Range: o.range ?? "",
        Dice: o.dice ?? "",
        Injury: o.injury ?? "",
        "Special rules": o.description,
      })
    else if (o.category === "Faction Abilities & Spells" || o.category === "Unit Upgrades") {
      const Goetic = powerLabel(o, u.faction)
      profile.abilities.push(Goetic ? { ...row, Goetic } : row)
    } else
      profile.equipment.push({
        ...row,
        ...(o.armourModifier
          ? { "Injury modifier": o.armourModifier, ...(o.inProfile ? { InProfile: "yes" } : {}) }
          : {}),
      })
  }
  for (const a of profile.abilities) {
    const blocked = a.Goetic && blockedPower(profile, a.Name)
    if (blocked) warnings.add(a.Name + " · " + blocked)
  }
  profile.keywords = [...keys].map((Name) => ({ Name, Description: explain(Name) }))
  profile.guide = [...tagged]
    .filter((k) => !keys.has(k))
    .map((Name) => ({ Name, Description: explain(Name) }))
  profile.ducats = String(cost.ducats)
  profile.glory = String(cost.glory)
  const checks = modelLimits(c, u, all, cost.ducats, kitDucats)
  for (const limit of checks) if (limit.warning) warnings.add(limit.warning)
  const summary = battlekit(profile)
  return {
    profile,
    cost,
    armour: summary.armour,
    checks,
    breakdown: summary.breakdown,
    warnings: [...summary.warnings, ...warnings],
    fixed: effectiveFixed,
    chosen,
  }
}

// Only the GM may replace a profile. Rebuild player choices from trusted current
// data at write time. Keep the token's most recent battle state through change().
export function applyOperation(
  current: Unit | undefined,
  op: Operation,
  gm: boolean,
  book?: Published,
): Unit {
  if ("profile" in op) {
    check(gm && !op.profile.kit, "Only the GM can edit a manual profile.")
    return change(current, op)
  }
  if (!("select" in op)) {
    check(
      "use" in op ||
        "resetUses" in op ||
        "counter" in op ||
        "toggle" in op ||
        "condition" in op ||
        "elevation" in op,
      "Unknown operation.",
    )
    if ("counter" in op) check(op.by === 1 || op.by === -1, "Invalid counter change.")
    check(
      !("counter" in op) || ["blood", "infection", "blessing", "sin"].includes(op.counter),
      "Invalid counter.",
    )
    check(!("toggle" in op) || ["activated", "tracking"].includes(op.toggle), "Invalid toggle.")
    return change(current, op)
  }
  check(Array.isArray(op.select) && op.select.every(validId), "Invalid loadout selection.")
  const old = current?.profile.kit
  check(book && book.revision === op.revision, "Armoury changed. Reopen this editor.")
  check(
    gm || (!op.settings && old && old.revision === op.revision),
    "Ask the GM to review this profile.",
  )
  const settings = gm && op.settings ? op.settings : old?.settings
  check(settings, "GM assignment required.")
  const { profile } = compose(book, settings, op.select, gm, old)
  return change(current, { profile, previous: op.previous })
}

export function listNames(c: Catalog, includeItems = false) {
  const titles = new Map<string, string>()
  for (const u of c.units) titles.set(u.list, [u.faction, u.variant].filter(Boolean).join(" / "))
  if (includeItems)
    for (const o of c.items)
      if (!titles.has(o.list)) titles.set(o.list, o.list === "core" ? "Core equipment" : o.list)
  return new Map([...titles].sort((a, b) => a[1].localeCompare(b[1], "en")))
}
