import { applyCondition, updateUses, reconcileUses, type UseChange } from "./usage.ts"
import { validateKit, type Loadout } from "./loadout-schema.ts"
export const ns = "io.github.masternoiza.skirmish"
export const key = ns + "/unit"
export const conditions = ["Standing", "Down", "Out of Action"] as const
export const counters = ["blood", "blessing", "infection"] as const
export type Counter = (typeof counters)[number]
export type State = Record<Counter, number> & {
  sin?: number
  used?: string[]
  wheel?: true
  tracking: boolean
  condition: (typeof conditions)[number]
  activated: boolean
  elevation: number
}
export const fields = {
  unit: "Unit name",
  model: "Model name",
  faction: "Faction",
  warband: "Warband",
  movement: "Movement",
  ranged: "Ranged",
  melee: "Melee",
  armour: "Armour",
  base: "Base",
  modelHeight: "Model height",
  ducats: "Ducat cost",
  glory: "Glory cost",
}
export { stats } from "./loadout-schema.ts"
export const groups = {
  weapons: ["Name", "Type", "Range", "Dice", "Injury", "Keywords", "Special rules"],
  armor: ["Name", "Injury modifier", "Keywords", "Description", "Values / costs"],
  equipment: ["Name", "Description", "Values / costs", "Injury modifier"],
  keywords: ["Name", "Description"],
  abilities: ["Name", "Description"],
}
export type Group = keyof typeof groups
export type Entry = Record<string, string>
export type Profile = Record<keyof typeof fields, string> &
  Record<Group, Entry[]> & {
    kit?: Loadout
    modifierNotes?: string[]
    guide?: Entry[]
    sumArmour?: boolean
  }
export type Unit = { version: 1; profile: Profile; state: State }
export function blank(name = ""): Unit {
  return {
    version: 1,
    profile: {
      unit: name,
      model: "",
      faction: "",
      warband: "",
      movement: "",
      ranged: "",
      melee: "",
      armour: "",
      base: "",
      modelHeight: "",
      ducats: "",
      glory: "",
      weapons: [],
      armor: [],
      equipment: [],
      keywords: [],
      abilities: [],
    },
    state: {
      blood: 0,
      blessing: 0,
      infection: 0,
      tracking: false,
      activated: false,
      elevation: 0,
      condition: "Standing",
    },
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}
export function read(raw: unknown): Unit | undefined {
  if (raw === undefined) return
  const error = new Error("Unsupported or damaged unit data. No changes were saved.")
  if (!object(raw) || raw.version !== 1 || !object(raw.profile) || !object(raw.state)) throw error
  // Older profiles lack height (before 0.1.4) or the separate armor list (before 0.1.5).
  // Add missing fields in memory without reclassifying the user's equipment.
  let profile = raw.profile
  if (!("modelHeight" in profile)) profile = { ...profile, modelHeight: "" }
  if (!("armor" in profile)) profile = { ...profile, armor: [] }
  const state = raw.state
  if (
    Object.keys(fields).some((k) => typeof profile[k] !== "string") ||
    !conditions.some((c) => c === state.condition) ||
    typeof state.tracking !== "boolean" ||
    typeof state.activated !== "boolean" ||
    (state.wheel !== undefined && (state.wheel !== true || state.condition !== "Standing")) ||
    !Number.isFinite(state.elevation) ||
    (state.used !== undefined &&
      (!Array.isArray(state.used) ||
        state.used.some((id) => typeof id !== "string") ||
        new Set(state.used).size !== state.used.length)) ||
    (state.sin !== undefined && (!Number.isSafeInteger(state.sin) || Number(state.sin) < 0)) ||
    counters.some((k) => !Number.isSafeInteger(state[k]) || Number(state[k]) < 0)
  )
    throw error
  if (profile.sumArmour !== undefined && typeof profile.sumArmour !== "boolean") throw error
  if (
    profile.modifierNotes !== undefined &&
    (!Array.isArray(profile.modifierNotes) ||
      profile.modifierNotes.some((line) => typeof line !== "string"))
  )
    throw error
  if (profile.kit !== undefined) validateKit(profile.kit as Loadout)
  if (
    profile.guide !== undefined &&
    (!Array.isArray(profile.guide) ||
      profile.guide.some(
        (e) => !object(e) || typeof e.Name !== "string" || typeof e.Description !== "string",
      ))
  )
    throw error
  for (const [k, names] of Object.entries(groups)) {
    const list = profile[k]
    if (
      !Array.isArray(list) ||
      list.some(
        (row) =>
          !object(row) ||
          typeof row.Name !== "string" ||
          (row.Once !== undefined && row.Once !== "yes" && row.Once !== "no") ||
          (row.Source !== undefined && typeof row.Source !== "string") ||
          (row.Keywords !== undefined && typeof row.Keywords !== "string") ||
          (row.Goetic !== undefined && typeof row.Goetic !== "string") ||
          names.some((n) => row[n] !== undefined && typeof row[n] !== "string"),
      )
    )
      throw error
  }
  return (profile === raw.profile ? raw : { ...raw, profile }) as Unit
}

export type Change =
  | UseChange
  | { counter: Counter | "sin"; by: 1 | -1 }
  | { toggle: "activated" | "tracking" }
  | { condition: State["condition"] }
  | { elevation: number }
  | { profile: Profile; previous?: Profile }
export function change(current: Unit | undefined, action: Change): Unit {
  if ("profile" in action) {
    if (JSON.stringify(current?.profile) !== JSON.stringify(action.previous))
      throw new Error("Profile changed elsewhere. Cancel and reopen the editor to review it.")
    if (!action.profile.unit.trim()) throw new Error("Enter a unit name.")
    const unit = current ?? blank()
    const state = reconcileUses(unit.profile, action.profile, unit.state)
    return read({ ...unit, profile: action.profile, state })!
  }
  if (!current) throw new Error("Assign a unit first.")
  const state = { ...current.state }
  if ("use" in action || "resetUses" in action) updateUses(current.profile, state, action)
  else if ("counter" in action) {
    if (action.counter !== "infection" || state.tracking)
      state[action.counter] = Math.max(0, (state[action.counter] ?? 0) + action.by)
  } else if ("toggle" in action) state[action.toggle] = !state[action.toggle]
  else if ("condition" in action) applyCondition(state, action.condition)
  else state.elevation = action.elevation
  return read({ ...current, state })!
}
export function parseHeight(value: string) {
  const clean = value.trim().replace(",", ".")
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean) || !Number.isFinite(Number(clean)))
    throw new Error("Enter a height in inches, e.g. −1.5.")
  return Number(clean)
}
export interface Badge {
  text: string
  color: string
  marker?: Counter | "sin"
}
export function badges(s: State): Badge[] {
  const entries: Badge[] = []
  if (s.blood) entries.push({ marker: "blood", text: String(s.blood), color: "#a03932" })
  if (s.blessing) entries.push({ marker: "blessing", text: String(s.blessing), color: "#835c1c" })
  if (s.sin) entries.push({ marker: "sin", text: String(s.sin), color: "#604278" })
  if (s.tracking && s.infection)
    entries.push({ marker: "infection", text: String(s.infection), color: "#376b50" })
  entries.push(
    {
      text: { Standing: "ST", Down: "DN", "Out of Action": "OOA" }[s.condition],
      color: s.condition === "Standing" ? "#303b3c" : "#852e29",
    },
    { text: s.activated ? "✓" : "○", color: s.activated ? "#276254" : "#303b3c" },
    {
      text: "△ " + (s.elevation > 0 ? "+" : "") + String(s.elevation).replace("-", "−") + "″",
      color: "#275675",
    },
  )
  return entries
}
