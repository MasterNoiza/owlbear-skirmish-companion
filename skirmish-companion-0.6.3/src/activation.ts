import { check } from "./armoury.ts"
import type { Battle, Live } from "./battle.ts"
import { ns } from "./model.ts"

export const activationKey = ns + "/activation"
export type Mode = "Solo" | "Fireteam" | "Command"
export type Run = {
  id: string
  epoch: string
  mode: Mode
  band: string
  member: string
  token: string
  infectedAtStart?: boolean
  spread?: boolean
  spells?: string[]
  partner?: string
}
export type Actor = { member: string; token: Live }
export function running(b: Battle, band: string, actor: Actor) {
  const run = actor.token.run
  if (
    run &&
    typeof run.id === "string" &&
    run.id &&
    (run.spells === undefined ||
      (Array.isArray(run.spells) && run.spells.every((s) => typeof s === "string"))) &&
    b.epoch &&
    run.epoch === b.epoch &&
    run.band === band &&
    run.member === actor.member &&
    run.token === actor.token.id &&
    ["Solo", "Command", "Fireteam"].includes(run.mode)
  )
    return run
}
export function paired(a?: Run, b?: Run) {
  return (
    !!a &&
    !!b &&
    a.mode === "Fireteam" &&
    b.mode === "Fireteam" &&
    a.id === b.id &&
    a.partner === b.token &&
    b.partner === a.token
  )
}
export type Action = Mode | "Finish" | "Cancel" | "Undo"
export function activationPlan(b: Battle, band: string, actors: Actor[], op: Action) {
  const epoch = b.epoch
  const force = b.forces.find((f) => f.band === band)
  check(
    epoch &&
      force &&
      actors.length > 0 &&
      actors.length <= 2 &&
      actors.every((a) => force.members.includes(a.member)),
    "Check the selected participants.",
  )
  const runs = actors.map((a) => running(b, band, a))
  const [first, second] = runs
  const joint = actors.length === 2
  check(!joint || actors[0].token.id !== actors[1].token.id, "Select two distinct tokens.")
  if (op === "Finish" || op === "Cancel") {
    check(
      first &&
        (!joint || paired(first, second)) &&
        !(op === "Finish" && !joint && first.mode === "Fireteam"),
      "Fireteam changed. Check both models before finishing.",
    )
  } else {
    check(runs.every((r) => !r) && joint === (op === "Fireteam"), "Check current activations.")
    if (op !== "Command")
      check(
        actors.every((a) => a.token.state.activated === (op === "Undo")),
        "Activation status changed. Review it.",
      )
  }
  const id = crypto.randomUUID()
  return actors.map(({ member, token }, i) => {
    const run: Run | null =
      op === "Finish" || op === "Cancel" || op === "Undo"
        ? null
        : {
            id,
            epoch,
            band,
            token: token.id,
            mode: op,
            infectedAtStart: token.state.tracking && token.state.infection > 0,
            member,
            ...(joint ? { partner: actors[1 - i].token.id } : {}),
          }
    const activated =
      op === "Undo"
        ? false
        : op === "Finish" && first?.mode !== "Command"
          ? true
          : token.state.activated
    return { id: token.id, run, activated }
  })
}
