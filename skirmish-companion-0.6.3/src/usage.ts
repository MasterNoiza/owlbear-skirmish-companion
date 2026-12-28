import type { Profile, State } from "./model.ts"

export type UseChange = { use: string; spent: boolean } | { resetUses: true }

// Count copies separately. Reordering unrelated gear must not move checkmarks.
export function uses(p: Profile) {
  const result: { id: string; name: string; kind: string; legacy: string }[] = []
  const counts = new Map<string, number>()
  for (const section of ["keywords", "abilities", "weapons", "armor", "equipment"] as const) {
    for (const row of p[section]) {
      const name = row.Name.trim()
      if (!name) continue
      const consumable = row.Keywords?.split(",").some(
        (k) => k.trim().toUpperCase() === "CONSUMABLE",
      )
      const tough = section === "keywords" && name.toUpperCase() === "TOUGH"
      const innate =
        section === "abilities" &&
        ["Memento Mori", "Broken on the Wheel", "Chosen Sons"].includes(name)
      if (!consumable && !tough && !innate && row.Once !== "yes") continue
      const legacyKey = section + ":" + name
      const key = row.Source ? "item:" + row.Source : legacyKey
      const ordinal = (counts.get(legacyKey) ?? 0) + 1
      counts.set(legacyKey, ordinal)
      const n = row.Source ? (counts.get(key) ?? 0) + 1 : ordinal
      counts.set(key, n)
      result.push({
        legacy: legacyKey + ":" + ordinal,
        id: key + ":" + n,
        name: name + (n > 1 ? " #" + n : ""),
        kind: consumable ? "Consumable" : "Once per battle",
      })
    }
  }
  return result
}

export function updateUses(p: Profile, state: State, op: UseChange) {
  const spent = new Set(state.used)
  if ("use" in op) {
    const row = uses(wheelProfile(p, state)).find((r) => r.id === op.use)
    if (typeof op.spent !== "boolean" || !row)
      throw Error("Use unavailable. Review the current card.")
    if (row.name === wheelName) {
      if (op.spent) {
        if (state.condition !== "Standing" || spent.has(op.use))
          throw Error("The wheel requires a standing shrine and an unused sacrifice.")
        state.wheel = true
      } else delete state.wheel
    }
    if (op.spent) spent.add(op.use)
    else spent.delete(op.use)
  } else {
    if (op.resetUses !== true) throw Error("Invalid reset.")
    delete state.wheel
    spent.clear()
  }
  if (spent.size) state.used = [...spent]
  else delete state.used
}

export function reconcileUses(old: Profile, p: Profile, state: State) {
  if (!state.used) return state
  const before = old.kit?.settings,
    after = p.kit?.settings
  const same =
    before?.template === after?.template &&
    before?.link?.band === after?.link?.band &&
    before?.link?.member === after?.link?.member
  // Older profiles had no offer IDs. Match their section, name and copy number once.
  const available = same ? uses(p) : []
  const remaining = new Set(available.map((r) => r.id))
  const migrated = new Map(available.map((r) => [r.legacy, r.id]))
  const next: State = {
    ...state,
    used: state.used.map((k) => migrated.get(k) ?? k).filter((k) => remaining.has(k)),
  }
  if (!next.used?.length) delete next.used
  if (next.wheel && !available.some((r) => r.name === wheelName && next.used?.includes(r.id)))
    delete next.wheel
  return next
}

export const wheelName = "Broken on the Wheel"
export function wheelProfile(p: Profile, state: State): Profile {
  if (!state.wheel) return p
  return {
    ...p,
    armour: "0",
    keywords: p.keywords.filter(
      (k) => !["TOUGH", "NEGATE SHRAPNEL"].includes(k.Name.trim().toUpperCase()),
    ),
  }
}

export function applyCondition(state: State, result: State["condition"]) {
  if (!state.wheel) state.condition = result
  else if (result === "Down") state.blood++
  else if (result === "Out of Action") {
    delete state.wheel
    state.blood = 0
  }
}
