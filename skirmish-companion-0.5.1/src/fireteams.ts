import { check, object } from "./loadout-schema.ts"
import type { Catalog, Offer } from "./armoury.ts"
import type { Profile } from "./model.ts"
import type { Member, Plan } from "./roster.ts"

export type Fireteam = {
  first: string
  second: string
  source: "regular" | "hound" | "sworn" | "mind" | "plutocracy" | "other"
}
type Source = Fireteam["source"]
const labels: Record<Source, string> = {
  regular: "Regular fireteam",
  hound: "Loyal Hound",
  sworn: "Sworn Brethren",
  mind: "Enslaved Mind",
  plutocracy: "Plutocracy",
  other: "Other / house rule",
}

// Only the choice and its two foreign keys are portable. Costs, capabilities
// and the permanent Companion bond are always derived from the current roster.
export function parseTeams(teams: Fireteam[] | undefined, ids: Set<string>) {
  if (teams === undefined) return []
  check(Array.isArray(teams) && teams.length <= 150, "Invalid fireteam list.")
  const used = new Set<string>()
  return teams.map((entry, i) => {
    const prefix = "Fireteam " + (i + 1) + " · "
    check(object(entry), prefix + "Invalid entry.")
    const { first, second, source } = entry
    check(typeof source === "string" && Object.hasOwn(labels, source), prefix + "Unknown source.")
    check(
      ids.has(first) && ids.has(second) && first !== second,
      prefix + "Choose two different members of this roster.",
    )
    check(
      !used.has(first) && !used.has(second),
      prefix + "A model is already paired. Edit or disband its existing team first.",
    )
    used.add(first)
    used.add(second)
    return { first, second, source }
  })
}

export function withoutMember(p: Plan, id: string) {
  return {
    members: p.members.filter((m) => m.id !== id),
    bonds: p.bonds?.filter((b) => b.construct !== id && b.alchemist !== id),
    fireteams: p.fireteams?.filter((t) => t.first !== id && t.second !== id),
  }
}

export function teamFee(source: Source) {
  return source === "hound" ? 5 : 0
}

type Row = { m: Member; result?: { profile: Profile; chosen: Offer[]; fixed: Offer[] } }
export function teamRoster(c: Catalog, p: Plan, rows: Row[]) {
  const units = new Map(c.units.filter((u) => u.list === p.list).map((u) => [u.id, u]))
  // These are the list IDs in the existing private catalogues. Other lists
  // can still pair members explicitly with an agreed house rule.
  const antioch =
    ["na", "aby", "pap", "eir", "alb", "pru", "red"].includes(p.list) ||
    [...units.values()].some((u) => u.faction === "New Antioch")
  const red = antioch && p.list === "red"
  const alamut = p.list === "ala"
  const cap = antioch ? (p.list === "pru" ? 3 : 2) : alamut ? 1 : 0
  const people = rows.map(({ m, result }, i) => {
    const unit = units.get(m.template)
    const gear = result ? [...result.fixed, ...result.chosen] : []
    const has = (name: string) => gear.some((o) => o.name === name)
    const keyword = (word: string) =>
      result?.profile.keywords.some((o) => o.Name.toUpperCase() === word)
    const companion = has("Trench Companion")
    const faris =
      unit?.name.startsWith("Mamluk Faris") ||
      ["s8", "s8b", "s8c"].some((suffix) => m.template === p.list + suffix)
    return {
      id: m.id,
      title: String(i + 1).padStart(2, "0") + " · " + m.name,
      unit: unit?.name ?? m.template,
      fielded: m.fielded,
      exempt: !!unit?.ignoreFieldStrength,
      elite: !!keyword("ELITE"),
      dog: m.template === "reddog" || unit?.name === "Trench Dog",
      faris: !!faris,
      mind: has("Enslaved Mind"),
      companion,
      loyal: companion && has("Loyal Beast"),
      concentrated: antioch && !faris && !keyword("MERCENARY"),
    }
  })
  const byId = new Map(people.map((person) => [person.id, person]))
  const names = {
    ...labels,
    regular: alamut
      ? "Killing Squad"
      : cap === 3
        ? "Expert Fireteams"
        : antioch
          ? "New Antioch · Regular"
          : "Regular fireteam",
  }
  const sources: Source[] = []
  if (cap) sources.push("regular")
  if (red) sources.push("hound")
  if (people.some((m) => m.faris)) sources.push("sworn")
  if (people.some((m) => m.mind || m.unit === "Takwin Homunculus")) sources.push("mind")
  if (p.campaign) sources.push("plutocracy")
  sources.push("other")
  const teams = p.fireteams ?? []
  const regular = teams.filter((t) => t.source === "regular").length
  const hounds = teams.filter((t) => t.source === "hound").length
  const warnings: string[] = []
  if (regular > cap)
    warnings.push(names.regular + " · " + regular + " regular fireteams, limit " + cap + ".")
  if (hounds > (red ? 2 : 0))
    warnings.push("Loyal Hound · " + hounds + " additional fireteams, limit " + (red ? 2 : 0) + ".")
  const bonded = people.filter((m) => m.loyal)
  const partners = new Map<string, { number: number; partner: string; fee: number }>()
  const review = ({ first, second, source }: Fireteam) => {
    const a = byId.get(first)!,
      b = byId.get(second)!
    const notes: string[] = []
    if (a.loyal || b.loyal)
      notes.push("Loyal Beast already pairs this model with its Trench Companion.")
    if (source === "hound" && a.dog === b.dog)
      notes.push("Loyal Hound needs one Trench Dog and one non-dog model.")
    if (source === "sworn" && !((a.faris && b.elite) || (b.faris && a.elite)))
      notes.push("Sworn Brethren needs a Mamluk Faris and an ELITE partner.")
    if (source === "mind" && !a.mind && !b.mind)
      notes.push("Buy Enslaved Mind on the Homunculus in its loadout.")
    if (source === "plutocracy") {
      if (!p.campaign) notes.push("Plutocracy is a campaign skill.")
      if (b.elite) notes.push("The Plutocracy partner must be non-ELITE.")
    }
    return notes
  }
  const pairs = teams.map((team, i) => {
    const { first, second, source } = team
    const a = byId.get(first)!,
      b = byId.get(second)!
    const number = i + 1
    const fee = teamFee(source)
    partners.set(first, { number, partner: b.title, fee })
    partners.set(second, { number, partner: a.title, fee })
    return { number, a, b, source, fee, notes: review(team) }
  })
  return {
    people,
    byId,
    review,
    names,
    sources,
    regular,
    cap,
    hounds,
    red,
    warnings,
    bonded,
    partners,
    pairs,
  }
}
export type TeamRoster = ReturnType<typeof teamRoster>
