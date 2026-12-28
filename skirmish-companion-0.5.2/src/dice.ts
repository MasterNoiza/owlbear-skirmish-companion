import { check } from "./loadout-schema.ts"
import { ns } from "./model.ts"

export const presets = { Success: 2, Injury: 2, Bloodbath: 3 } as const
export type Preset = keyof typeof presets
export type Pool = { preset: Preset; bonus: number; modifier: number }
export type Roll = Pool & {
  name: string
  session: string
  turn: number
  at: number
  dice: number[]
}
export function poolSize(p: Pool) {
  check(
    Object.hasOwn(presets, p.preset) &&
      Number.isInteger(p.bonus) &&
      Math.abs(p.bonus) <= 30 &&
      Number.isFinite(p.modifier) &&
      Math.abs(p.modifier) <= 9999,
    "Use up to 30 additional dice and a modifier between −9999 and 9999.",
  )
  return presets[p.preset] + Math.abs(p.bonus)
}
export function score(p: Pool, dice: number[]) {
  check(
    dice.length === poolSize(p) && dice.every((n) => Number.isInteger(n) && n >= 1 && n <= 6),
    "Invalid dice.",
  )
  const indices = dice.map((_, i) => i).sort((a, b) => (dice[a] - dice[b]) * (p.bonus < 0 ? 1 : -1))
  const kept = indices.slice(0, presets[p.preset])
  return { kept, total: kept.reduce((sum, i) => sum + dice[i], 0) + p.modifier }
}
export function throwDice(p: Pool) {
  return Array.from({ length: poolSize(p) }, () => {
    let x
    do {
      x = crypto.getRandomValues(new Uint8Array(1))[0]
    } while (x >= 252)
    return 1 + (x % 6)
  })
}
const prefix = ns + "/roll-"
export function rollKey() {
  return prefix + crypto.randomUUID()
}
export function history(data: Record<string, unknown>, session: string) {
  const rows: { key: string; roll: Roll }[] = []
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith(prefix) || !value) continue
    const r = value as Roll
    if (
      r.session !== session ||
      typeof r.name !== "string" ||
      !Number.isSafeInteger(r.at) ||
      Math.abs(r.at) > 8.64e15 ||
      !Number.isSafeInteger(r.turn) ||
      r.turn < 1 ||
      !Array.isArray(r.dice)
    )
      continue
    try {
      score(r, r.dice)
      rows.push({ key, roll: r })
    } catch {
      continue
    }
  }
  return rows.sort((a, b) => b.roll.at - a.roll.at || b.key.localeCompare(a.key))
}
export function rollKeys(data: Record<string, unknown>) {
  return Object.keys(data).filter((k) => k.startsWith(prefix) && data[k] != null)
}
