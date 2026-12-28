import { check, object, str } from "./loadout-schema.ts"
import type { Catalog, Offer, Template } from "./armoury.ts"
import type { Profile } from "./model.ts"

// A limit counts either the whole roster (including reserves) or a single
// loadout for the listed templates. These are advisory, never save conditions.
const modelMeasures = [
  "weapons",
  "meleeHands",
  "ranged",
  "suits",
  "kitDucats",
  "modelDucats",
] as const
export type Limit = {
  list: string
  label: string
  ids?: string[]
  units?: string[]
  when?: string
  unless?: string
  min?: number
  max?: number
  maxAt1000?: number
  per?: string
  multiplier?: number
  belowKeyword?: string
  measure?: (typeof modelMeasures)[number] | "owners" | "half" | "otherDucats" | "otherModels"
}

export function validateLimits(c: Catalog) {
  if (c.limits === undefined) return
  check(Array.isArray(c.limits) && c.limits.length <= 3000, "Invalid list limits.")
  const units = new Map(c.units.map((u) => [u.id, u.list]))
  const items = new Map(c.items.map((o) => [o.id, o.list]))
  const lists = new Set(units.values())
  const amount = (n: number | undefined) =>
    n === undefined || (Number.isSafeInteger(n) && n >= 0 && n <= 1000000)
  for (const r of c.limits) {
    check(
      object(r) && lists.has(r.list) && str(r.label) && r.label.trim() && r.label.length <= 160,
      "Invalid limit name or list.",
    )
    const unit = (id: string) => units.get(id) === r.list
    const item = (id: string) => items.get(id) === r.list
    const group = (ids: string[] | undefined, valid: (id: string) => boolean) =>
      Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length && ids.every(valid)
    const numeric = r.min !== undefined || r.max !== undefined
    const dynamic = [r.per, r.belowKeyword, r.measure === "otherModels" ? true : undefined].filter(
      (x) => x !== undefined,
    ).length
    const message = "Invalid limit or reference · " + r.list + " · " + r.label
    check(
      amount(r.min) &&
        amount(r.max) &&
        amount(r.maxAt1000) &&
        (r.min ?? 0) <= (r.max ?? Infinity) &&
        (r.min ?? 0) <= (r.maxAt1000 ?? Infinity) &&
        (numeric || dynamic === 1) &&
        dynamic <= 1,
      message,
    )
    if (r.units !== undefined) {
      check(
        group(r.units, unit) &&
          !dynamic &&
          r.maxAt1000 === undefined &&
          r.multiplier === undefined &&
          (r.unless === undefined || (item(r.unless) && r.unless !== r.when)) &&
          (r.when === undefined || item(r.when)) &&
          (r.measure === undefined
            ? group(r.ids, item)
            : r.ids === undefined && modelMeasures.some((m) => m === r.measure)),
        message,
      )
    } else {
      check(
        r.unless === undefined &&
          (group(r.ids, unit) ||
            group(r.ids, item) ||
            (r.measure === "otherModels" && group(r.ids, (id) => unit(id) || item(id)))) &&
          (r.when === undefined || unit(r.when) || item(r.when)) &&
          (r.per === undefined || unit(r.per)) &&
          (r.multiplier === undefined ||
            (r.per !== undefined && amount(r.multiplier) && r.multiplier > 0)) &&
          (r.belowKeyword === undefined || (str(r.belowKeyword) && r.belowKeyword.trim())) &&
          (r.maxAt1000 === undefined || r.max !== undefined) &&
          (r.measure === undefined ||
            (r.measure === "owners" && group(r.ids, item)) ||
            (r.measure === "half" &&
              r.per !== undefined &&
              r.multiplier === undefined &&
              group(r.ids, item)) ||
            (r.measure === "otherModels" && r.ids!.some(unit)) ||
            (r.measure === "otherDucats" && group(r.ids, unit) && !dynamic)),
        message,
      )
    }
  }
}

function review(r: Limit, value: number, max = r.max) {
  const d = r.measure?.endsWith("Ducats") ? " D" : ""
  const prefix = r.label + " · " + value + d
  if (r.min !== undefined && value < r.min) return prefix + ", minimum " + r.min + d + "."
  if (max !== undefined && value > max) return prefix + ", limit " + max + d + "."
}

export function modelLimits(c: Catalog, u: Template, gear: Offer[], cost: number, kitCost: number) {
  const checks = []
  for (const r of c.limits ?? []) {
    if (
      !r.units?.includes(u.id) ||
      (r.unless && gear.some((o) => o.id === r.unless)) ||
      (r.when && !gear.some((o) => o.id === r.when))
    )
      continue
    let value: number
    switch (r.measure) {
      case "kitDucats":
        value = kitCost
        break
      case "modelDucats":
        value = cost
        break
      case "suits":
        value = gear.filter(
          (o) => o.type === "Armour" || (o.category === "Armor" && o.type !== "Shield"),
        ).length
        break
      case "meleeHands":
        value = gear
          .filter((o) => o.category === "Melee Weapons")
          .reduce((n, o) => n + (o.type === "2-Handed" ? 2 : 1), 0)
        break
      case "ranged":
        value = gear.filter((o) => o.category === "Ranged Weapons").length
        break
      case "weapons":
        value = gear.filter(
          (o) =>
            o.category === "Ranged Weapons" ||
            o.category === "Melee Weapons" ||
            o.category === "Grenades" ||
            o.range,
        ).length
        break
      default:
        value = gear.filter((o) => r.ids!.includes(o.id)).length
    }
    checks.push({
      label: r.label,
      value,
      unit: r.measure?.endsWith("Ducats") ? " D" : "",
      min: r.min,
      max: r.max,
      warning: review(r, value),
    })
  }
  return checks
}

type Row = {
  m: { template: string }
  result?: { profile: Profile; cost: { ducats: number }; fixed: Offer[]; chosen: Offer[] }
}
export type RosterCheck = {
  label: string
  value: number
  min?: number
  max?: number
  unit?: string
  warning?: string
}
export function rosterLimits(
  limits: Limit[],
  rows: Row[],
  counts: Map<string, number>,
  threshold: number | null,
) {
  const checks: RosterCheck[] = []
  for (const r of limits) {
    if (r.when && !counts.has(r.when)) continue
    let value = r.ids!.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0)
    let max = (threshold ?? 0) >= 1000 ? (r.maxAt1000 ?? r.max) : r.max
    if (r.measure === "owners") {
      value = rows.filter(
        ({ result }) =>
          result && [...result.fixed, ...result.chosen].some((o) => r.ids!.includes(o.id)),
      ).length
    } else if (r.measure === "otherDucats") {
      if (!value) continue
      value = rows.reduce(
        (sum, { m, result }) => sum + (r.ids!.includes(m.template) ? 0 : result!.cost.ducats),
        0,
      )
    } else if (r.measure === "otherModels")
      max = Math.min(max ?? Infinity, rows.filter((row) => !r.ids!.includes(row.m.template)).length)
    if (r.per) {
      const n = counts.get(r.per) ?? 0
      max = Math.min(
        max ?? Infinity,
        r.measure === "half" ? Math.floor(n / 2) : n * (r.multiplier ?? 1),
      )
    }
    if (r.belowKeyword) {
      const n = rows.filter(({ result }) =>
        result?.profile.keywords.some(
          (k) => k.Name.toUpperCase() === r.belowKeyword!.toUpperCase(),
        ),
      ).length
      max = Math.min(max ?? Infinity, Math.max(0, n - 1))
    }
    const message = review(r, value, max)
    checks.push({
      label: r.label,
      value,
      min: r.min,
      max,
      warning: message,
      unit: r.measure === "otherDucats" ? " D" : "",
    })
  }
  return checks
}
