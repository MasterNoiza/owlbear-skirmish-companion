export const stats = ["movement", "ranged", "melee", "armour", "base", "modelHeight"] as const
export type Cost = { ducats: number; glory: number }
export type Link = {
  band: string
  member: string
  scope?: "private" | "scene"
  owner?: string
  token?: string
  remoteEdit?: string
  remotePrevious?: string[]
  remoteBase?: string[]
}
export type Settings = {
  link?: Link
  template: string
  campaign?: boolean
  model: string
  warband: string
  adjustments: Cost
  finalArmour?: string
  keywordOverride?: string
  stats: Partial<Record<(typeof stats)[number], string>>
  prices: Record<string, Cost>
}
export type Loadout = { revision: string; settings: Settings; ids: string[] }
export function check(value: unknown, msg: string): asserts value {
  if (!value) throw Error(msg)
}
export const object = (o: unknown) => !!o && typeof o === "object" && !Array.isArray(o)
export const str = (v: unknown) => typeof v === "string" && v.length <= 8000
export const split = (s?: string) =>
  s
    ?.split(",")
    .map((x) => x.trim())
    .filter(Boolean) ?? []
export const validId = (s: string) =>
  typeof s === "string" && /^[a-z0-9][a-z0-9_-]{0,89}$/i.test(s) && !(s in Object.prototype)
export function checkCost(c: Cost, signed = false) {
  check(
    object(c) &&
      [c.ducats, c.glory].every(
        (v) => Number.isSafeInteger(v) && Math.abs(v) <= 1000000 && (signed || v >= 0),
      ),
    "Use whole amounts for ducats and glory.",
  )
}
export function validateKit(kit: Loadout) {
  const s = kit?.settings
  check(
    object(kit) &&
      str(kit.revision) &&
      kit.revision &&
      Array.isArray(kit.ids) &&
      kit.ids.every(validId) &&
      object(s) &&
      validId(s.template) &&
      str(s.model) &&
      str(s.warband) &&
      object(s.stats) &&
      (s.finalArmour === undefined ||
        (str(s.finalArmour) && /^[+−–-]?\d{1,4}$/.test(s.finalArmour))) &&
      (s.keywordOverride === undefined || str(s.keywordOverride)) &&
      object(s.prices) &&
      (s.campaign === undefined || typeof s.campaign === "boolean"),
    "Invalid loadout.",
  )
  check(
    Object.entries(s.stats).every(([k, v]) => stats.some((key) => key === k) && str(v)),
    "Invalid profile overrides.",
  )
  if (s.link !== undefined)
    check(
      object(s.link) &&
        validId(s.link.band) &&
        validId(s.link.member) &&
        (s.link.scope === undefined || s.link.scope === "private" || s.link.scope === "scene") &&
        [s.link.remotePrevious, s.link.remoteBase].every(
          (v) => v === undefined || (Array.isArray(v) && v.every(validId)),
        ) &&
        [s.link.owner, s.link.token, s.link.remoteEdit].every((v) => v === undefined || str(v)),
      "Invalid member link.",
    )
  checkCost(s.adjustments, true)
  for (const [id, p] of Object.entries(s.prices)) {
    check(validId(id), "Invalid price override.")
    checkCost(p)
  }
}
