import test from "node:test"
import assert from "node:assert/strict"
import { activationPlan, paired, running } from "../src/activation.ts"
import { emptyBattle, readBattle } from "../src/battle.ts"
import { identity, openEvent, seal, status, timeline, purge } from "../src/requests.ts"

const battle = {
  ...emptyBattle(),
  revision: "one",
  epoch: "turn",
  session: "game",
  forces: [
    {
      band: "band",
      members: ["m1", "m2"],
      shaken: false,
      ducats: null,
      glory: null,
      fieldStrength: null,
    },
  ],
}
const models = battle.forces[0].members.map((member) => ({
  member,
  token: { id: "token-" + member, state: { activated: false } },
}))
function apply(actors, op) {
  const changes = activationPlan(battle, "band", actors, op)
  return actors.map(({ member }, i) => ({
    member,
    token: { ...changes[i], state: { activated: changes[i].activated } },
  }))
}
test("Fireteams finish together, corrections apply individually", () => {
  const team = apply(models, "Fireteam")
  assert.ok(paired(...team.map((a) => a.token.run)))
  assert.ok(team.every((a) => !a.token.state.activated))
  assert.throws(() => apply(team.slice(0, 1), "Finish"))
  assert.throws(() => apply([team[0], models[1]], "Finish"))
  assert.equal(apply(team.slice(0, 1), "Cancel")[0].token.run, null)
  assert.ok(apply(team, "Cancel").every((a) => !a.token.state.activated && !a.token.run))
  const done = apply(team, "Finish")
  assert.ok(done.every((a) => a.token.state.activated && !a.token.run))
  assert.throws(() => apply(done, "Fireteam"))
  assert.equal(apply([done[0]], "Undo")[0].token.state.activated, false)
})
test("Command preserves Activated before and after a solo activation", () => {
  const solo = [models[0]]
  for (const group of [solo, apply(apply(solo, "Solo"), "Finish")]) {
    const commanded = apply(group, "Command")
    assert.throws(() => apply(commanded, "Solo"))
    assert.equal(
      apply(commanded, "Finish")[0].token.state.activated,
      group[0].token.state.activated,
    )
  }
})
test("Older battles remain readable and stale or copied actions are ignored", () => {
  const { session, epoch, ...old } = battle
  assert.deepEqual(readBattle(old), old)
  assert.throws(() => readBattle({ ...old, session }))
  const [actor] = apply(models, "Fireteam")
  assert.ok(running(battle, "band", actor))
  assert.equal(running({ ...battle, epoch: "next" }, "band", actor), undefined)
  assert.equal(
    running(battle, "band", { ...actor, token: { ...actor.token, id: "copy" } }),
    undefined,
  )
})
const keys = await Promise.all(
  ["a", "b", "gm", "c"].map((id) => identity({ room: "r", session: "s", id })),
)
const people = keys.map((k) => ({ id: k.id, name: k.id, gm: k.id === "gm", keys: k.announcement }))
const [a, b, gm, c] = keys.map((me) => ({ me, people }))
const question = {
  kind: "ask",
  to: ["b"],
  gms: ["gm"],
  text: "Can I see you?",
  attacker: "Kern",
  target: "Abigail",
}
test("Requests are private to the participants and GM and scoped to their battle", async () => {
  const { key, value } = await seal(a, 1, question)
  assert.ok(!JSON.stringify(value).includes(question.text))
  for (const d of [a, b, gm]) assert.equal((await openEvent(d, key, value)).text, question.text)
  assert.equal(await openEvent(c, key, value), undefined)
  assert.equal(await openEvent({ ...b, me: { ...b.me, session: "other" } }, key, value), undefined)
  assert.equal(await openEvent(a, key + "2", value), undefined)
  await assert.rejects(seal(a, 1, { ...question, gms: [] }))
  assert.deepEqual(purge({ [key]: value, battle: {}, other: 42 }), { [key]: null })
})
test("Recipients reply once, only author or GM resolves and clock skew retains replies", async () => {
  async function event(sender, body, t) {
    const { key, value } = await seal(sender, 1, body, t)
    return await openEvent(gm, key, value)
  }
  const q = await event(a, question)
  const thread = q.id
  const t = timeline([q], "b").threads.get(thread)
  assert.equal(status(t, "b"), "Your response")
  assert.equal(status(t, "a"), "Waiting for reply")
  const answer = { kind: "answer", thread, text: "Agree" }
  const resolve = { kind: "resolve", thread }
  await assert.rejects(seal(c, 1, answer, t))
  await assert.rejects(seal(b, 1, resolve, t))
  const reply = await event(b, answer, t)
  const answered = timeline([reply, q], "a").threads.get(thread)
  assert.equal(status(answered, "a"), "Answered")
  await assert.rejects(seal(b, 1, answer, answered))
  const end = await event(gm, resolve, answered)
  const events = [q, { ...reply, at: end.at + 1000 }, end]
  const final = timeline(events, "b")
  assert.equal(final.log.length, 3)
  assert.equal(status(final.threads.get(thread), "b"), "Resolved")
  assert.equal(timeline(events, "c").log.length, 0)
  await assert.rejects(seal(a, 1, resolve, final.threads.get(thread)))
})
