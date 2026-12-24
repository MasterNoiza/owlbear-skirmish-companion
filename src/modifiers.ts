import { check, str, split, type Settings } from "./loadout-schema.ts"
import { fields, type Profile } from "./model.ts"
import type { Offer, Template } from "./armoury.ts"

export const modifierLabels = {
  setMovement: "Set movement (e.g. 8″ Flying)",
  setRanged: "Set ranged (e.g. +1 DICE)",
  setMelee: "Set melee (e.g. +1 DICE)",
  addMovement: "Movement bonus (inches)",
  addRanged: "Ranged bonus (dice)",
  addMelee: "Melee bonus (dice)",
  minBase: "Minimum round base (mm)",
  removeAbilities: "Remove named profile abilities",
  grantKeywords: "Grant model keywords",
  removeKeywords: "Remove model keywords",
}
export type Modifiers = Partial<Record<keyof typeof modifierLabels, string>>
export const modifierFields = Object.keys(modifierLabels) as (keyof Modifiers)[]
const number = (text: string) => Number(text.replace(",", ".").replace(/[−–]/g, "-"))

export function validateModifiers(o: Offer) {
  for (const key of modifierFields) {
    const v = o[key]
    if (v === undefined || v === "") continue
    check(str(v) && v.trim() && v.length <= 200, "Invalid " + key + " on " + o.name)
    if (key.startsWith("add") || key === "minBase") {
      check(
        /^[+−–-]?\d{1,4}([.,]\d{1,3})?$/.test(v) && (key !== "minBase" || number(v) > 0),
        "Invalid " + key + " on " + o.name + ". Enter a number without units.",
      )
    }
  }
}

const signed = (n: number) => (n >= 0 ? "+" : "") + n
const changes = [
  ["movement", "setMovement", "addMovement"],
  ["ranged", "setRanged", "addRanged"],
  ["melee", "setMelee", "addMelee"],
] as const

// Start from the template every time. Replacing, adding and applying the GM's
// final override are separate passes, independent of the order of purchases.
export function applyModifiers(
  profile: Profile,
  unit: Template,
  gear: Offer[],
  settings: Settings,
  warnings: Set<string>,
) {
  const notes: string[] = []
  const sources = gear.map((o) => {
    const m: Modifiers & { name: string } = { ...o }
    if (o.effect === "Legionnaire · Melee") m.setMelee ||= "+1 DICE"
    if (o.effect === "Legionnaire · Ranged") m.setRanged ||= "+1 DICE"
    if (o.effect?.startsWith("Strong"))
      m.grantKeywords = ["STRONG", o.grantKeywords].filter(Boolean).join(",")
    if (o.effect === "Strong · 32mm") m.minBase = String(Math.max(32, number(o.minBase || "0")))
    return m
  })
  for (const [stat, set, add] of changes) {
    const replacements = sources.filter((o) => o[set])
    const bonuses = sources.filter((o) => o[add])
    const override = settings.stats[stat]
    if (!replacements.length && !bonuses.length && override === undefined) continue
    let value = unit[stat]
    const parts = [value || "—"]
    const values = new Set(replacements.map((o) => o[set]!.trim()))
    if (values.size > 1) {
      warnings.add(fields[stat] + " · Conflicting replacements. Check with the GM.")
      parts.push("Conflicting values: " + replacements.map((o) => o.name + " " + o[set]).join(", "))
    } else if (values.size) {
      value = replacements[0][set]!.trim()
      parts.push(replacements.map((o) => o.name).join(", ") + " → " + value)
    }
    if (bonuses.length) {
      const match =
        stat === "movement"
          ? value.trim().match(/^(\d+(?:[.,]\d+)?)\s*["”″]?(\s*\/?\s*(?:Flying|Infantry))?$/i)
          : value.trim().match(/^([+−–-]?\s*\d+(?:[.,]\d+)?)\s*(?:dice|die)?$/i)
      if (match) {
        const sum =
          number(match[1].replace(/\s/g, "")) + bonuses.reduce((n, o) => n + number(o[add]!), 0)
        const rounded = Number(sum.toFixed(3))
        value = stat === "movement" ? rounded + "″" + (match[2] || "") : signed(rounded) + " DICE"
        for (const o of bonuses) parts.push(o.name + " " + signed(number(o[add]!)))
      } else {
        const msg = fields[stat] + " · Check manually: " + bonuses.map((o) => o.name).join(", ")
        warnings.add(msg)
        parts.push("Bonus not applied · " + msg)
      }
    }
    if (override !== undefined) parts.push("GM override")
    profile[stat] = override ?? value
    notes.push(fields[stat] + " · " + parts.join(" · ") + " = " + profile[stat])
  }
  const bases = sources.filter((o) => o.minBase)
  if (bases.length || settings.stats.base !== undefined) {
    const min = Math.max(0, ...bases.map((o) => number(o.minBase!)))
    const match = unit.base.trim().match(/^([0-9]+(?:[.,][0-9]+)?)\s*(?:mm)?$/i)
    if (!match && min) warnings.add("Check base manually · Minimum " + min + "mm")
    const size = match && number(match[1]) < min ? min + "mm" : unit.base
    profile.base = settings.stats.base ?? size
    const parts = bases.map((o) => o.name + " ≥ " + o.minBase + "mm")
    if (settings.stats.base !== undefined) parts.push("GM override")
    notes.push(["Base", unit.base || "—", ...parts].join(" · ") + " = " + profile.base)
  }
  const keys = new Map(split(unit.keywords).map((tag) => [tag.toUpperCase(), tag]))
  for (const action of ["grantKeywords", "removeKeywords"] as const) {
    for (const o of sources) {
      const list = split(o[action])
      if (!list.length) continue
      const grant = action === "grantKeywords"
      for (const tag of list) {
        const key = tag.toUpperCase()
        if (!grant) keys.delete(key)
        else if (!keys.has(key)) keys.set(key, tag)
      }
      notes.push(o.name + (grant ? " grants " : " removes ") + list.join(", "))
    }
  }
  if (settings.keywordOverride !== undefined) {
    keys.clear()
    for (const tag of split(settings.keywordOverride)) keys.set(tag.toUpperCase(), tag)
    notes.push("GM keywords · " + (settings.keywordOverride || "None"))
  }
  for (const o of sources) {
    for (const ability of split(o.removeAbilities)) {
      if (!profile.abilities.some((a) => a.Name === ability)) continue
      profile.abilities = profile.abilities.filter((a) => a.Name !== ability)
      notes.push(o.name + " removes " + ability)
    }
  }
  if (notes.length) profile.modifierNotes = notes
  return new Set(keys.values())
}
