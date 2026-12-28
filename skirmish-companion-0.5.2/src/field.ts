import { applyCondition } from "./usage.ts"
import { check } from "./loadout-schema.ts"
import type { State, Counter } from "./model.ts"
import type { Force } from "./battle.ts"
import type { Run } from "./activation.ts"

export type Edit =
  | { marker: Counter | "sin"; by: number }
  | { tracking: true }
  | { spread: true }
  | { spell: string }
  | { condition: State["condition"] }
export function editField(before: State, prior: Run | undefined, edit: Edit) {
  const state = { ...before }
  let run = prior
  if ("marker" in edit) {
    const { marker, by } = edit
    const n = (state[marker] ?? 0) + by
    check(Number.isSafeInteger(by) && Number.isSafeInteger(n) && n >= 0, "Insufficient markers.")
    check(marker !== "infection" || state.tracking, "Enable Infection first.")
    state[marker] = n
  } else if ("tracking" in edit) state.tracking = true
  else if ("condition" in edit) applyCondition(state, edit.condition)
  else if ("spell" in edit) {
    check(run, "Start an activation first.")
    const spells = run.spells ?? []
    run = {
      ...run,
      spells: spells.includes(edit.spell)
        ? spells.filter((n) => n !== edit.spell)
        : [...spells, edit.spell],
    }
  } else {
    check(
      run &&
        run.mode !== "Command" &&
        run.infectedAtStart !== false &&
        !run.spread &&
        state.tracking &&
        state.infection > 0 &&
        state.infection < 6,
      "Check Infection and activation.",
    )
    state.infection++
    run = { ...run, spread: true }
  }
  return { state, run }
}
export function freshState(s: State): State {
  return {
    blood: 0,
    blessing: 0,
    infection: 0,
    tracking: s.tracking,
    condition: "Standing",
    activated: false,
    elevation: 0,
  }
}
export const noAdjustments = { initiative: 0, morale: 0, losses: 0 }
export function census(
  rows: { name: string; state?: State; companion: boolean }[],
  adjust: Force["counts"] = noAdjustments,
) {
  const standing = rows.filter((r) => r.state?.condition === "Standing")
  const down = rows.filter((r) => r.state?.condition === "Down")
  const out = rows.filter((r) => r.state?.condition === "Out of Action")
  const missing = rows.filter((r) => !r.state)
  const pets = rows.filter((r) => r.companion)
  const initiative = standing.length + pets.length + adjust.initiative
  const morale = rows.length + adjust.morale
  const losses = down.length + out.length + adjust.losses
  return {
    initiative,
    morale,
    losses,
    threshold: Math.ceil(morale / 2),
    standing,
    down,
    out,
    missing,
    pets,
  }
}
export function guidance(faction: string, list: string) {
  const common = [
    "Count standing models on the field. Check reserves and start-of-turn choices.",
    "Check effects before the first action. Apply costs manually.",
    "Review Down and Out of Action totals, Shaken and end-of-turn effects.",
  ]
  if (faction === "New Antioch")
    return [
      "Check deployment and any split fireteams.",
      "Fireteams may act together. Review Concentrated Attack on eligible partners.",
      "Check leader and equipment bonuses before rolling.",
    ]
  if (faction === "Iron Sultanate")
    return [
      "Check delayed entry (Secret Paths) and adjust the on-field count.",
      "Check Alchemist bonds, formulas and eligible fireteams.",
      "Review Alchemist bonuses and any models still off the field.",
    ]
  if (faction === "Cult of the Black Grail")
    return [
      list === "hun"
        ? "Review the Hag’s start-of-turn choice and nearby models."
        : "Check the scenario and strain choices before acting.",
      "Apply Infection growth before actions. Check Grail Hounds nearby." +
        (list === "dir" ? " Use Command for Hegemon’s Will." : ""),
      "Check Terrifying (−1 die for affected opponents except Court and Black Grail).",
    ]
  if (faction.startsWith("Court of the Seven"))
    return [
      "Review patron restrictions and Sin sources.",
      list === "pri"
        ? "Pride · Check exposed ELITE models and restricted Sin donors."
        : list === "lus"
          ? "Lust · Review friendly damage and non-DEMONIC Sin donors."
          : "Review Sin gains, substitutions and casting costs. Check patron exceptions.",
      "Check patron effects and exemptions before morale.",
    ]
  if (faction === "Trench Pilgrims")
    return [
      "Review deployment and procession effects.",
      "Record Castigator dice and Martyrdom Device casualties.",
      "Apply saved Castigator dice. Exclude qualifying Martyrdom Device losses.",
    ]
  if (faction === "Heretic Legions")
    return [
      "Check deployment and legion-specific turn effects.",
      "Review Blood payments for spells. Check Dark Blessing when a Wretched falls.",
      "Check Dark Blessing recipients and morale modifiers.",
    ]
  return common
}
