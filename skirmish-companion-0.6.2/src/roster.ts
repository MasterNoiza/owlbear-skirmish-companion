import { parseTeams, teamRoster, type Fireteam } from "./fireteams.ts"
import { rosterLimits, type RosterCheck } from "./limits.ts"
import { check, compose, settingsFor, type Published, type Selection } from "./armoury.ts"
import { object, validId } from "./loadout-schema.ts"
import type { Profile } from "./model.ts"

export type Member = {
  id: string
  name: string
  template: string
  items: string[]
  fielded: boolean
}
export type Plan = {
  version: 1
  kind: "warband" | "template"
  // Local library classification only. Portable warband files work in either tab.
  asTemplate?: true
  id: string
  name: string
  list: string
  rosterDucats: number | null
  fieldStrength: number | null
  ducats: number | null
  glory: number | null
  campaign: boolean
  members: Member[]
  bonds?: { construct: string; alchemist: string }[]
  fireteams?: Fireteam[]
  specialistForce?: true
}
export function createPlan(kind: Plan["kind"], list: string): Plan {
  return {
    version: 1,
    kind,
    id: crypto.randomUUID(),
    name: "",
    list,
    rosterDucats: null,
    fieldStrength: null,
    ducats: null,
    glory: null,
    campaign: false,
    members: [],
  }
}
export const copyMember = (m: Member): Member => ({
  ...m,
  id: crypto.randomUUID(),
  items: m.items.slice(),
})
export function copyPlan(p: Plan): Plan {
  const members = p.members.map(copyMember)
  const ids = new Map(p.members.map((m, i) => [m.id, members[i].id]))
  const fireteams = p.fireteams?.map(({ first, second, source }) => ({
    first: ids.get(first)!,
    second: ids.get(second)!,
    source,
  }))
  return {
    ...p,
    id: crypto.randomUUID(),
    name: p.name.slice(0, 93) + " (copy)",
    members,
    ...(p.bonds
      ? {
          bonds: p.bonds.map((b) => ({
            construct: ids.get(b.construct)!,
            alchemist: ids.get(b.alchemist)!,
          })),
        }
      : {}),
    ...(fireteams ? { fireteams } : {}),
  }
}
export const isActiveWarband = (p: Plan) => p.kind === "warband" && !p.asTemplate

export function portablePlan(plan: Plan): Plan {
  const { asTemplate, ...file } = plan
  return file
}

export function asWarbandTemplate(plan: Plan): Plan {
  check(plan.kind === "warband", "Choose a warband file.")
  return { ...copyPlan(plan), name: plan.name, asTemplate: true }
}

export function createFromTemplate(plan: Plan, name: string): Plan {
  check(plan.asTemplate, "Choose a warband template.")
  return { ...copyPlan(portablePlan(plan)), name: name.trim() }
}

export function modelChoices(plans: Plan[], list: string) {
  return plans.flatMap((plan) => {
    if (isActiveWarband(plan) || plan.list !== list) return []
    return plan.members.map((member, i) => ({
      id: plan.id + "/" + member.id,
      name: plan.asTemplate ? plan.name + " · " + (i + 1) + ". " + member.name : plan.name,
      member,
    }))
  })
}

function named(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 100
}
function budget(n: number | null) {
  return n === null || (Number.isSafeInteger(n) && n >= 0 && n <= 100000000)
}
// Portable files carry choices, never profiles, overrides, prices or player identities.
export function parsePlan(value: unknown): Plan {
  const p = value as Plan
  check(
    object(p) &&
      p.version === 1 &&
      ["warband", "template"].includes(p.kind) &&
      (p.asTemplate === undefined || (p.kind === "warband" && p.asTemplate === true)) &&
      validId(p.id) &&
      named(p.name) &&
      validId(p.list) &&
      budget(p.rosterDucats) &&
      budget(p.fieldStrength) &&
      budget(p.ducats) &&
      budget(p.glory) &&
      (p.specialistForce === undefined ||
        (p.specialistForce === true && p.list === "pap" && p.kind === "warband")) &&
      typeof p.campaign === "boolean" &&
      Array.isArray(p.members) &&
      p.members.length <= 300,
    "Invalid library file, name or budget. Use a version 1 warband or template.",
  )
  const ids = new Set<string>()
  const members = p.members.map((m) => {
    check(
      object(m) &&
        validId(m.id) &&
        !ids.has(m.id) &&
        named(m.name) &&
        validId(m.template) &&
        (m.fielded === undefined || typeof m.fielded === "boolean") &&
        Array.isArray(m.items) &&
        m.items.length <= 100 &&
        m.items.every(validId),
      "Invalid member or duplicate ID.",
    )
    ids.add(m.id)
    return {
      id: m.id,
      name: m.name,
      template: m.template,
      fielded: m.fielded ?? true,
      items: m.items.slice(),
    }
  })
  const linked = new Set<string>()
  if (p.bonds !== undefined) check(Array.isArray(p.bonds), "Invalid alchemist links.")
  const bonds = (p.bonds ?? []).map((b) => {
    check(
      b &&
        p.list === "wis" &&
        members.some((m) => m.id === b.construct && m.template === "wish") &&
        members.some((m) => m.id === b.alchemist && m.template === "wisa") &&
        !linked.has(b.construct) &&
        !linked.has(b.alchemist),
      "Check Homunculus and Alchemist assignments.",
    )
    linked.add(b.construct)
    linked.add(b.alchemist)
    return { construct: b.construct, alchemist: b.alchemist }
  })
  const fireteams = parseTeams(p.fireteams, ids)
  check(p.kind !== "template" || members.length === 1, "A template needs exactly one model.")
  return {
    version: 1,
    kind: p.kind,
    ...(p.asTemplate ? { asTemplate: true as const } : {}),
    id: p.id,
    name: p.name,
    list: p.list,
    rosterDucats: p.rosterDucats,
    fieldStrength: p.fieldStrength,
    ducats: p.ducats,
    glory: p.glory,
    campaign: p.campaign,
    ...(p.specialistForce ? { specialistForce: true as const } : {}),
    members,
    ...(bonds.length ? { bonds } : {}),
    ...(fireteams.length ? { fireteams } : {}),
  }
}

// Draft members are immutable. Reuse unchanged previews while editing one row or a budget.
const previews = new WeakMap<
  Member,
  {
    book: Published
    band: string
    list: string
    campaign: boolean
    value: ReturnType<typeof compose>
  }
>()
export function recruit(book: Published, p: Plan, m: Member) {
  const band = p.kind === "warband" ? p.name : ""
  const prev = previews.get(m)
  if (
    prev &&
    prev.book === book &&
    prev.band === band &&
    prev.list === p.list &&
    prev.campaign === p.campaign
  )
    return prev.value
  const u = book.catalog.units.find((u) => u.id === m.template && u.list === p.list)
  check(u, "Missing unit or different list · " + m.template)
  const settings = {
    ...settingsFor(u),
    model: m.name,
    warband: p.kind === "warband" ? p.name : "",
    campaign: p.campaign,
  }
  const value = compose(book, settings, m.items, false)
  previews.set(m, { book, band, list: p.list, campaign: p.campaign, value })
  return value
}
export function verifyPlan(book: Published, p: Plan) {
  const plan = parsePlan(p)
  check(
    book.revision && book.catalog.units.some((u) => u.list === plan.list),
    "Publish the matching armoury first.",
  )
  for (const m of plan.members) recruit(book, plan, m)
  return plan
}
export function assignment(book: Published, p: Plan, m: Member, previous?: Profile): Selection {
  check(isActiveWarband(p) && p.members.includes(m), "Select a warband member.")
  const { profile } = recruit(book, p, m)
  const settings = { ...structuredClone(profile.kit!.settings), link: { band: p.id, member: m.id } }
  if (previous?.modelHeight) settings.stats.modelHeight = previous.modelHeight
  return { revision: book.revision, settings, select: m.items.slice(), previous }
}
// Keep the agreed amounts portable so toggling the Papal adjustment is reversible.
export function budgetLimits(p: Plan) {
  const special = p.list === "pap" && p.specialistForce
  const adjusted = (value: number | null, amount: number) =>
    value === null ? null : Math.max(0, value + (special ? amount : 0))
  return {
    rosterDucats: adjusted(p.rosterDucats, -200),
    ducats: adjusted(p.ducats, -200),
    glory: adjusted(p.glory, 11),
  }
}
export function totals(book: Published, p: Plan, rosterOnly = false) {
  const limitsForPlan = budgetLimits(p)
  const checks: RosterCheck[] = []
  const roster = { ducats: 0, glory: 0 },
    force = { ducats: 0, glory: 0 }
  const warnings: string[] = []
  const forceWarnings: string[] = []
  const rules = (book.catalog.limits ?? []).filter((r) => r.list === p.list && !r.units)
  // An explicit overall cap replaces the older free-text limit for these IDs.
  const capped = new Set(
    rules
      .filter((r) => !r.when && r.max !== undefined && r.measure !== "otherDucats")
      .flatMap((r) => r.ids!),
  )
  const counts = new Map<string, number>()
  const limits = new Map<string, { name: string; max: number }>()
  let legion = 0,
    regular = 0,
    elite = 0
  function count(key: string, name: string, max?: number) {
    counts.set(key, (counts.get(key) ?? 0) + 1)
    if (max !== undefined && !capped.has(key)) limits.set(key, { name, max })
  }
  const rows = p.members.map((m) => {
    try {
      const result = recruit(book, p, m)
      const u = book.catalog.units.find((u) => u.id === m.template)!
      if (result.profile.keywords.some((o) => o.Name === "ELITE")) elite++
      const limit = u.note.match(/\bRoster\s+(?:\d+\s*[-–]\s*)?(\d+)/i)
      const secondWitch = u.id === "witch" && p.list === "hl" && (limitsForPlan.ducats ?? 0) >= 1000
      count(u.id, u.name, secondWitch ? 2 : limit ? Number(limit[1]) : undefined)
      if (result.chosen.some((o) => o.effect?.startsWith("Legionnaire"))) legion++
      else if (
        book.catalog.items.some(
          (o) =>
            o.effect?.startsWith("Legionnaire") &&
            o.list === p.list &&
            o.units
              ?.split(",")
              .map((x) => x.trim())
              .includes(m.template),
        )
      )
        regular++
      for (const item of [...result.fixed, ...result.chosen]) {
        const match = item.note?.match(/\bLimit\s*:\s*(\d+)/i)
        count(item.id, item.name, match ? Number(match[1]) : undefined)
      }
      for (const sum of m.fielded ? [roster, force] : [roster]) {
        sum.ducats += result.cost.ducats
        sum.glory += result.cost.glory
      }
      return { m, result }
    } catch (e) {
      return { m, error: e instanceof Error ? e.message : String(e) }
    }
  })
  const teams = teamRoster(book.catalog, p, rows)
  const fielded = teams.people.reduce(
    (sum, m) => sum + (m.fielded ? Number(!m.exempt) + Number(m.companion) : 0),
    0,
  )
  for (const pair of teams.pairs) {
    roster.ducats += pair.fee * 2
    force.ducats += pair.fee * (Number(pair.a.fielded) + Number(pair.b.fielded))
  }
  const incomplete = rows.some((r) => !r.result)
  if (incomplete)
    warnings.push("Incomplete costs. Review the marked models against the current armoury.")
  if (p.kind === "template")
    return { rows, roster, force, fielded, warnings, incomplete, teams, checks, forceWarnings }
  if (!incomplete && p.members.length) {
    for (const u of book.catalog.units) {
      if (u.list !== p.list) continue
      const min = Number(u.note.match(/\bRoster\s+(\d+)/i)?.[1] ?? 0)
      const n = counts.get(u.id) ?? 0
      if (min || limits.has(u.id))
        checks.push({ label: u.name, value: n, min: min || undefined, max: limits.get(u.id)?.max })
      if (n < min)
        warnings.push("Check roster requirement · " + u.name + " · " + n + ", minimum " + min + ".")
    }
    const grouped = rosterLimits(rules, rows, counts, limitsForPlan.ducats)
    for (const r of grouped) if (r.warning) warnings.push(r.warning)
    checks.unshift({ label: "ELITE", value: elite, max: 6 })
    checks.push(...grouped)
    if (legion || regular)
      checks.push({ label: "Legionnaires vs regular Troopers", value: legion, max: regular })
  }
  if (elite > 6) warnings.push("ELITE · " + elite + " in roster, limit 6.")
  for (const [id, { name, max }] of limits) {
    const n = counts.get(id)!
    if (!incomplete && !book.catalog.units.some((u) => u.id === id))
      checks.push({ label: name, value: n, max })
    if (n > max) warnings.push(name + " · " + n + " in roster, limit " + max + ".")
  }
  if (legion > regular)
    warnings.push("Legionnaires outnumber regular Troopers (" + legion + " vs " + regular + ").")
  const excess = (label: string, amount: number, max: number | null, unit: string) =>
    max !== null && amount > max
      ? label + " exceeds " + max + " " + unit + " by " + (amount - max) + " " + unit + "."
      : undefined
  const over = excess("Roster", roster.ducats, limitsForPlan.rosterDucats, "D")
  if (over) warnings.push(over)
  if (!rosterOnly) {
    if (p.fieldStrength !== null && fielded > p.fieldStrength)
      forceWarnings.push(
        "Field Strength exceeded · " + fielded + " models, limit " + p.fieldStrength + ".",
      )
    const ducats = excess("Force", force.ducats, limitsForPlan.ducats, "D")
    const glory = excess("Force", force.glory, limitsForPlan.glory, "G")
    if (ducats) forceWarnings.push(ducats)
    if (!p.campaign && glory) forceWarnings.push(glory)
    warnings.push(...forceWarnings)
  }
  return { rows, roster, force, fielded, warnings, incomplete, teams, checks, forceWarnings }
}
