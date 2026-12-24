import { activationKey, type Run } from "./activation.ts"
import { check, type Published } from "./armoury.ts"
import { key, ns, read, type State } from "./model.ts"
import { budgetLimits, totals, type Plan } from "./roster.ts"

export const battleKey = ns + "/battle"
export const phases = ["Initiative", "Activation", "Morale"] as const
export type Force = Pick<Plan, "ducats" | "glory" | "fieldStrength"> & {
  band: string
  members: string[]
  counts?: { initiative: number; morale: number; losses: number }
  shaken: boolean
}
export type Battle = {
  version: 1
  session?: string
  epoch?: string
  revision: string
  turn: number
  phase: (typeof phases)[number]
  initiative: string
  active: string
  forces: Force[]
}
export function emptyBattle(): Battle {
  return {
    version: 1,
    revision: "",
    turn: 1,
    phase: "Initiative",
    initiative: "",
    active: "",
    forces: [],
  }
}

export function readBattle(data: unknown): Battle {
  if (data == null) return emptyBattle()
  const b = data as Battle
  const valid = (id: unknown) => typeof id === "string" && id.length <= 90 && !!id.trim()
  const limit = (v: number | null) =>
    v === null || (Number.isSafeInteger(v) && v >= 0 && v <= 100000000)
  const error = "Cannot read this battle. Check its version and selections."
  check(
    b.version === 1 &&
      ((b.session === undefined && b.epoch === undefined) ||
        (valid(b.session) && valid(b.epoch))) &&
      valid(b.revision) &&
      Number.isSafeInteger(b.turn) &&
      b.turn > 0 &&
      phases.includes(b.phase) &&
      Array.isArray(b.forces) &&
      b.forces.length,
    error,
  )
  const ids = new Set<string>()
  for (const f of b.forces) {
    check(
      f &&
        valid(f.band) &&
        !ids.has(f.band) &&
        typeof f.shaken === "boolean" &&
        (f.counts === undefined ||
          (!!f.counts &&
            [f.counts.initiative, f.counts.morale, f.counts.losses].every(
              (n) => Number.isSafeInteger(n) && Math.abs(n) <= 999,
            ))) &&
        limit(f.ducats) &&
        limit(f.glory) &&
        limit(f.fieldStrength) &&
        Array.isArray(f.members) &&
        f.members.length &&
        f.members.length <= 300 &&
        f.members.every(valid) &&
        new Set(f.members).size === f.members.length,
      error,
    )
    ids.add(f.band)
  }
  check(
    [b.active, b.initiative].every((id) => id === "" || ids.has(id)),
    error,
  )
  return b
}
export function newForce(p: Plan): Force {
  return {
    band: p.id,
    members: p.members.map((m) => m.id),
    shaken: false,
    ducats: p.ducats,
    fieldStrength: p.fieldStrength,
    glory: p.campaign ? null : p.glory,
  }
}
export function fieldReport(book: Published, p: Plan, f: Force) {
  const selection = new Set(f.members)
  const plan = {
    ...p,
    ducats: f.ducats,
    fieldStrength: f.fieldStrength,
    glory: p.campaign ? p.glory : f.glory,
    members: p.members.map((m) => ({ ...m, fielded: selection.has(m.id) })),
  }
  const result = totals(book, plan)
  const rows = result.rows.filter((row) => row.m.fielded)
  const warnings = [...result.forceWarnings]
  if (rows.length !== selection.size)
    warnings.push("A selected member left this roster. Edit the selection.")
  if (rows.some((row) => !row.result))
    warnings.push("Incomplete cost. Check the selected models against the armoury.")
  for (const pair of result.teams.pairs)
    if (pair.a.fielded !== pair.b.fielded)
      warnings.push(
        "Fireteam " + pair.number + " is split · " + pair.a.title + " / " + pair.b.title,
      )
  return {
    ...result,
    limits: { ...budgetLimits(plan), fieldStrength: f.fieldStrength },
    selected: rows,
    warnings,
  }
}

// The public selection contains only member IDs. Derive live values from
// visible scene links, ignoring private assignments and copied tokens.
type Token = {
  id: string
  type: string
  layer: string
  visible: boolean
  metadata: Record<string, unknown>
}
export type Live = {
  run?: Run
  id: string
  state: State
  template: string
  profile: import("./model.ts").Profile
}
export function liveTokens(items: Token[], gm: boolean) {
  const groups = new Map<string, Map<string, Live | null>>()
  for (const item of items) {
    if (item.type !== "IMAGE" || item.layer !== "CHARACTER" || (!gm && !item.visible)) continue
    try {
      const unit = read(item.metadata[key])
      const settings = unit?.profile.kit?.settings
      const link = settings?.link
      if (
        !unit ||
        !settings ||
        !link ||
        link.scope === "private" ||
        (link.token && link.token !== item.id)
      )
        continue
      const group = groups.get(link.band) ?? new Map<string, Live | null>()
      group.set(
        link.member,
        group.has(link.member)
          ? null
          : {
              id: item.id,
              state: unit.state,
              profile: unit.profile,
              template: settings.template,
              run: item.metadata[activationKey] as Run | undefined,
            },
      )
      groups.set(link.band, group)
    } catch {
      /* An unreadable token cannot supply a battle state. */
    }
  }
  return groups
}
