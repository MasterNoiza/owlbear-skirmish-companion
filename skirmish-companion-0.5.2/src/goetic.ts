import type { Offer } from "./armoury.ts"
import type { Entry, Profile } from "./model.ts"

export const powerCategory = "Goetic Powers"

// Earlier catalogues stored the classification in the description, with
// costs in the offer note. They did not include costs for fixed spells.
const legacyCosts = new Map([
  ["Burning Inferno", "1–3"],
  ["Blood Magic", "1"],
  ["Left-Hand Path", "2"],
  ["Oracle Beast Cloak", "3"],
  ["Shadow-Walker", "2"],
])
const legacy = (description?: string) => /^(?:Innate )?Goetic Power\b/.test(description ?? "")
export function isPower(o: Offer) {
  return (
    o.category === "Faction Abilities & Spells" &&
    (o.type === "Goetic Spell" || o.type === "Goetic Ability" || legacy(o.description))
  )
}

export function offerNote(o: Offer) {
  if (!isPower(o)) return o.note
  // The casting price is displayed next to the type. Keep any GM notes.
  return o.note?.replace(/^(?:Spell\s*\([^)]+\)|Ability)(?:\s*·\s*|$)/i, "")
}
export function powerLabel(o: Offer, faction: string) {
  if (!isPower(o)) return ""
  const cost =
    o.note
      ?.match(/Spell\s*\((?:Cost\s+)?([0-9]+(?:[–\-\/][0-9]+)*)\)/i)?.[1]
      ?.replaceAll("-", "–") ?? (legacy(o.description) ? legacyCosts.get(o.name) : undefined)
  if (o.type === "Goetic Ability") return "Ability"
  if (!cost) return o.type === "Goetic Spell" ? "Spell" : "Ability"
  return "Spell · " + cost + (faction.startsWith("Heretic Legions") ? " Blood" : " Sin")
}

// The token snapshot remains readable even when its catalogue is unavailable.
// Only enrich older rows from the exact published revision that created them.
export function separatePowers(p: Profile, offers: Offer[] = []) {
  const powers: Entry[] = [],
    abilities: Entry[] = []
  for (const a of p.abilities) {
    if (a.Goetic) powers.push(a)
    else if (p.kit && legacy(a.Description)) {
      const offer = offers.find(
        (o) => o.name === a.Name && isPower(o) && (p.kit!.ids.includes(o.id) || o.fixedOnly),
      )
      const cost = legacyCosts.get(a.Name)
      powers.push({
        ...a,
        Goetic: offer ? powerLabel(offer, p.faction) : cost ? "Spell · " + cost + " Sin" : "Power",
      })
    } else abilities.push(a)
  }
  return { powers, abilities }
}

export function castingNote(p: Profile) {
  if (p.faction.startsWith("Heretic Legions"))
    return "Spend Blood from enemies or friendly Wretched."
  if (p.faction.includes("High Cathedra of Pride"))
    return "Use friendly DEMONIC sources. Other models with Goetic Powers cannot contribute."
  if (p.faction.includes("Flesh Divan of Lust"))
    return "Spend Sin from friendly models, including non-DEMONIC allies."
  return "Split the Sin cost among friendly DEMONIC models anywhere on the battlefield."
}
export function blockedPower(p: Profile, name: string) {
  return name === "Oracle Beast Cloak" && p.equipment.some((e) => e.Name === "Bestial Skin Cloak")
    ? "Cannot cast while wearing Bestial Skin Cloak."
    : ""
}
export function rosterPowerLimit(o: Offer, others: string[], selected: string[]) {
  if (!isPower(o)) return
  const max = o.note?.match(/\bLimit\s*:\s*(\d+)/i)?.[1]
  if (!max) return
  const used = [...others, ...selected].filter((id) => id === o.id).length
  return { used, max: Number(max) }
}
