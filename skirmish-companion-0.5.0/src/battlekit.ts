import type { Entry, Profile } from "./model.ts"

// Read the saved rows so the card works without a scene catalogue, including 0.2.0 tokens.
// Injury dice, conditional effects and weapon damage are never defensive modifiers.
function modifier(text: string) {
  const value = text
    .trim()
    .replace(/[−–]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/\s*(?:injury )?modifier$/i, "")
  if (!/^[+-]?\s*\d+$/.test(value)) return
  const n = Number(value.replace(/\s/g, ""))
  if (Number.isSafeInteger(n)) return value.startsWith("+") ? n : -Math.abs(n)
}
const display = (n: number) => String(n).replace("-", "−")
const keyword = (row: Entry, k: string) =>
  String(row.Keywords ?? "")
    .split(",")
    .some((s) => s.trim().toUpperCase() === k)
const combo = (row: Entry) =>
  row.Combo === "yes" ||
  (row.Combo === undefined &&
    /^(Trench Shield|Holy Icon Shield|Shotgun|Automatic Shotgun|Blunderbuss|Submachine Gun|Bayonet|Polearm)$/i.test(
      row.Name,
    ))
const shield = (row: Entry) => row.Kind === "Shield" || (!row.Kind && /\bshield\b/i.test(row.Name))

function armourSummary(p: Profile, warnings: string[]) {
  const base = modifier(p.armour || "0")
  const sources: string[] = []
  let sum = base ?? 0
  for (const row of [...p.armor, ...p.equipment]) {
    const value = row["Injury modifier"]
    if (!value) continue
    if (
      row.InProfile === "yes" ||
      (row.InProfile === undefined &&
        p.kit?.settings.template === "anointed" &&
        row["Values / costs"] === "Included" &&
        row.Name === "Reinforced Armour")
    ) {
      sources.push(row.Name + " already in base")
      continue
    }
    const n = modifier(value)
    if (n === undefined) continue
    sum += n
    sources.push(row.Name + " " + display(n))
  }
  const final = p.kit?.settings.finalArmour
  if (final !== undefined) {
    sum = modifier(final)!
    sources.push("GM override " + display(sum))
  } else if (base === undefined || !Number.isSafeInteger(sum)) {
    if (sources.length)
      warnings.push("Check armour manually. The base value is not a whole number.")
    return { armour: p.armour, breakdown: "" }
  }
  // The -3 floor applies to the final Injury Roll, after all modifiers (p. 22).
  if (sum < -3)
    warnings.push(
      "Armour " +
        display(sum) +
        " exceeds 3 protection. Apply all modifiers before limiting the final Injury modifier to −3.",
    )
  return {
    armour: sources.length ? display(sum) : p.armour,
    breakdown: sources.length
      ? ["Base " + (base === undefined ? p.armour : display(base)), ...sources].join(" · ")
      : "",
  }
}

function weaponKind(w: Entry) {
  if (w.Type === "Grenade" || w.Category === "Grenades") return "grenade"
  if (w.Type === "Special") return ""
  if (w.Category === "Melee Weapons") return "melee"
  if (w.Category === "Ranged Weapons") return "ranged"
  // 0.2.0 stored only range and hands. Dual-purpose pistols belong to ranged.
  if (/\d|ranged/i.test(w.Range ?? "") || keyword(w, "PISTOL")) return "ranged"
  if (/melee|close/i.test(w.Range ?? "") || /melee/i.test(w.Type ?? "")) return "melee"
  if (/ranged/i.test(w.Type ?? "")) return "ranged"
  return ""
}

// Rulebook pp. 25–27, 33, 36 and 43. Warnings only, never change the selection.
export function battlekit(p: Profile) {
  const warnings: string[] = []
  const armour =
    p.kit || p.sumArmour ? armourSummary(p, warnings) : { armour: p.armour, breakdown: "" }
  if (!p.kit && !p.sumArmour) return { ...armour, warnings }
  const gear = [...p.weapons, ...p.equipment, ...p.armor]
  const shields = p.armor.filter(shield)
  const held = gear.filter((o) => keyword(o, "HELD"))
  const strong =
    p.keywords.some((o) => o.Name.toUpperCase() === "STRONG") ||
    (p.kit?.settings.keywordOverride === undefined && p.armor.some((o) => keyword(o, "STRONG")))
  if (shields.length > 1) warnings.push("Only one shield per model.")
  if (p.armor.length - shields.length > 1) warnings.push("Only one suit of armour per model.")
  if (
    shields.length &&
    p.armor.some(
      (o) => o.NoShield === "yes" || (o.NoShield === undefined && o.Name === "Armour of Cobar"),
    )
  )
    warnings.push("This armour cannot be worn with a shield.")
  if (new Set(p.weapons.filter((w) => weaponKind(w) === "grenade").map((o) => o.Name)).size > 1)
    warnings.push("Only one grenade type per model.")
  if (
    !strong &&
    !p.keywords.some((o) => o.Name.toUpperCase() === "NEGATE HEAVY") &&
    gear.filter((o) => keyword(o, "HEAVY")).length > 1
  )
    warnings.push("Only one Heavy item without Strong or Negate Heavy.")
  const weapons = p.weapons.filter((w) => ["ranged", "melee"].includes(weaponKind(w)))
  const two = (o: Entry) => /^\s*(?:2|two)[ -]?hand/i.test(o.Type || "")
  const free = (o: Entry) =>
    o.FreeSlot === "yes" || (o.FreeSlot === undefined && o.Name === "Bayonet")
  const saint =
    p.unit === "Desecrated Saint" && p.faction.startsWith("Court of the Seven-Headed Serpent")
  const extraArm =
    p.kit?.settings.template === "wish" &&
    ["Additional Arm", "Human Hands"].every((name) => p.abilities.some((a) => a.Name === name))
  const negate = p.keywords.some((o) => o.Name.toUpperCase() === "NEGATE CUMBERSOME")
  if (saint) {
    const melee = weapons.filter((w) => weaponKind(w) === "melee")
    const chains = weapons.filter(
      (w) => w.Name === "Tormentor Chain" || w.Name === "Desidian Matchlock",
    )
    if (
      melee.length + chains.length + held.filter((o) => !weapons.includes(o)).length > 3 ||
      melee.filter(two).length > 1
    )
      warnings.push(
        "Desecrated Saint · three hands in total, including chains, matchlocks and held gear. At most one two-handed melee weapon.",
      )
    for (const name of ["Tormentor Chain", "Desidian Matchlock"])
      if (chains.filter((o) => o.Name === name).length > 1)
        warnings.push("Desecrated Saint · only one " + name + ".")
  }
  if (held.length && !saint) {
    // A HELD weapon itself occupies the held hand.
    const other = weapons.filter((w) => !held.includes(w))
    if (
      held.length > 2 ||
      other.length + shields.length + held.length > 2 ||
      weapons.some(two) ||
      held.filter((o) => !weapons.includes(o)).length > 1
    )
      warnings.push(
        "Held gear leaves one hand for a single one-handed weapon or a shield. No two-handed weapons, even with Shield Combo.",
      )
  }
  for (const kind of ["ranged", "melee"]) {
    if (saint && kind === "melee") continue
    const group = weapons.filter((o) => weaponKind(o) === kind)
    const oneHanded =
      strong && kind === "melee"
        ? group.find((o) => two(o) && (negate || !keyword(o, "CUMBERSOME")) && !free(o))
        : undefined
    const normal = group.filter((o) => !free(o))
    const both = normal.filter((o) => two(o) && o !== oneHanded)
    const bonus = extraArm && normal.some((o) => !two(o)) ? 1 : 0
    if (normal.length + both.length > 2 + bonus) {
      if (extraArm)
        warnings.push(
          "Too many " +
            kind +
            " weapons. Additional Arm grants one extra one-handed weapon in this category.",
        )
      else
        warnings.push(
          "Too many " +
            kind +
            " weapons. Carry one two-handed or two one-handed weapons" +
            (kind === "melee" && strong
              ? ". Strong reduces one non-Cumbersome melee weapon."
              : "."),
        )
    } else if (shields.length && normal.length > 1 + bonus)
      warnings.push(
        "Too many " + kind + " weapons with a shield. Carry at most " + (1 + bonus) + ".",
      )
    if (shields.length)
      for (const o of group) {
        if (two(o) && o !== oneHanded && (!combo(o) || !shields.every(combo)))
          warnings.push(o.Name + " needs Shield Combo on both the weapon and shield.")
      }
  }
  return { ...armour, warnings: [...new Set(warnings)] }
}
