import OBR from "@owlbear-rodeo/sdk"
import { useState } from "preact/hooks"
import {
  activationKey,
  activationPlan,
  paired,
  running,
  type Actor,
  type Action,
} from "./activation.ts"
import { battleKey, liveTokens, readBattle, type Battle } from "./battle.ts"
import { check } from "./armoury.ts"
import { key, read } from "./model.ts"
import { scenePlans, type Shared } from "./sync.ts"
import { ask } from "./dialog.ts"

async function commit(
  battle: Battle,
  band: Shared,
  actors: Actor[],
  action: Action,
  stopped: () => boolean,
) {
  const id = band.plan.id
  const [data, items, role] = await Promise.all([
    OBR.scene.getMetadata(),
    OBR.scene.items.getItems(),
    OBR.player.getRole(),
  ])
  const current = readBattle(data[battleKey])
  const roster = scenePlans(data).find((x) => x.plan.id === id)
  check(
    current.revision === battle.revision && roster?.revision === band.revision,
    "Battle or roster changed. Try again.",
  )
  const gm = role === "GM"
  const lookup = liveTokens(items, gm).get(id)
  const ids = actors.map((a) => a.token.id)
  const expected = activationPlan(current, id, actors, action)
  const stale = "Token or activation changed. Review both models."
  for (const a of actors) check(lookup?.get(a.member)?.id === a.token.id, stale)
  if (actors.length === 2)
    check(
      roster.plan.fireteams?.some(
        (t) =>
          actors.some((a) => a.member === t.first) && actors.some((a) => a.member === t.second),
      ),
      stale,
    )
  await OBR.scene.items.updateItems(ids, (drafts) => {
    check(!stopped() && drafts.length === actors.length, stale)
    const linked = liveTokens(drafts, gm).get(id)
    actors.forEach((a, i) => {
      const token = linked?.get(a.member)
      const item = drafts.find((t) => t.id === a.token.id)
      check(
        item &&
          token &&
          token.id === a.token.id &&
          token.template === a.token.template &&
          token.state.activated === a.token.state.activated &&
          running(current, id, { ...a, token })?.id === running(current, id, a)?.id,
        stale,
      )
      const next = expected[i]
      item.metadata[activationKey] = next.run
      if (next.activated !== token.state.activated) {
        const unit = read(item.metadata[key])!
        item.metadata[key] = { ...unit, state: { ...unit.state, activated: next.activated } }
      }
    })
  })
  const saved = liveTokens(await OBR.scene.items.getItems(ids), gm).get(id)
  check(
    expected.every((next, i) => {
      const t = saved?.get(actors[i].member)
      return t?.id === next.id && t.state.activated === next.activated && t.run?.id === next.run?.id
    }),
    "Update incomplete. Check each token and its permissions. Cancel a partial start or correct Activated individually.",
  )
}

export function Activation({
  battle,
  band,
  actor,
  partner,
  team,
  concentrated,
  stopped,
  execute,
}: {
  battle: Battle
  band: Shared
  actor: Actor
  partner?: Actor
  team?: number
  concentrated: boolean
  stopped: () => boolean
  execute: (fn: () => Promise<void>) => Promise<void>
}) {
  const [error, fail] = useState("")
  const id = band.plan.id
  const run = running(battle, id, actor)
  const other = partner && running(battle, id, partner)
  const together = paired(run, other)
  const broken = run?.mode === "Fireteam" && !together
  const done = actor.token.state.activated
  function act(op: Action) {
    const joint = together || op === "Fireteam"
    void execute(async () => {
      fail("")
      if (
        op === "Finish" &&
        joint &&
        !(await ask("Finish this fireteam and mark both models Activated?"))
      )
        return
      try {
        await commit(battle, band, joint && partner ? [actor, partner] : [actor], op, stopped)
      } catch (e) {
        fail(
          e instanceof Error
            ? e.message
            : "Update denied. Check native edit access to every token and review their current states.",
        )
      }
    })
  }
  return (
    <div class="activation">
      {run ? (
        <>
          <strong>{run.mode} in progress</strong>
          {broken ? (
            <span>Partner unavailable or changed. Check both tokens.</span>
          ) : (
            <button onClick={() => act("Finish")}>
              {together ? "Finish both" : run.mode === "Command" ? "End command" : "Finish"}
            </button>
          )}
          <button onClick={() => act("Cancel")}>{together ? "Cancel both" : "Cancel"}</button>
          {together && concentrated && (
            <span>
              Concentrated Attack · Check both hits against the same target before spending 3 Blood
              for a Bloodbath.
            </span>
          )}
          {run.mode === "Command" && <span>This command leaves Activated unchanged.</span>}
        </>
      ) : (
        <>
          {done ? (
            <button onClick={() => act("Undo")}>Undo activated</button>
          ) : (
            <button onClick={() => act("Solo")}>Start solo</button>
          )}
          {team !== undefined && partner && !done && !other && !partner.token.state.activated && (
            <button class="primary" onClick={() => act("Fireteam")}>
              Start both
            </button>
          )}
          <button title="Act without using a regular activation" onClick={() => act("Command")}>
            Command
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
