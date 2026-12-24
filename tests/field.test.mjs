import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { parseCatalog, applyOperation, compose, settingsFor } from "../src/armoury.ts"
import { blank, read, badges } from "../src/model.ts"
import { withoutMember } from "../src/fireteams.ts"
import {
  createPlan,
  parsePlan,
  copyPlan,
  asWarbandTemplate,
  createFromTemplate,
  verifyPlan,
} from "../src/roster.ts"
import { census, editField, freshState, guidance } from "../src/field.ts"
import { presets, score, throwDice, history, rollKey, rollKeys } from "../src/dice.ts"
import { castingNote } from "../src/goetic.ts"

test("Keep highest and lowest with ties, modifiers and both pool sizes", () => {
  for (const [preset, n] of Object.entries(presets)) {
    const high = { preset, bonus: 2, modifier: -1.5 }
    const dice = n === 2 ? [1, 6, 6, 2] : [4, 6, 4, 1, 6]
    assert.deepEqual(
      score(high, dice),
      n === 2 ? { kept: [1, 2], total: 10.5 } : { kept: [1, 4, 0], total: 14.5 },
    )
    assert.equal(score({ ...high, bonus: -2, modifier: 3 }, dice).total, n === 2 ? 6 : 12)
    const p = { preset, bonus: 0, modifier: 0 }
    assert.equal(score(p, Array(n).fill(5)).total, n * 5)
    for (let i = 0; i < 100; i++) {
      const roll = throwDice(high)
      assert.equal(roll.length, n + 2)
      assert.ok(roll.every((d) => Number.isInteger(d) && d >= 1 && d <= 6))
    }
  }
})
test("Invalid inputs cannot break history. Only current battle results display", () => {
  const r = {
    preset: "Success",
    name: "Alex",
    at: 120,
    session: "test",
    turn: 2,
    dice: [4, 3],
    bonus: 0,
    modifier: 1,
  }
  const data = {
    [rollKey()]: r,
    [rollKey()]: { ...r, at: 1 },
    [rollKey()]: { ...r, session: "other" },
    [rollKey()]: { ...r, dice: [7, 1] },
    [rollKey()]: null,
    foreign: r,
  }
  assert.equal(rollKeys(data).length, 4)
  assert.deepEqual(
    history(data, "test").map((x) => x.roll.at),
    [120, 1],
  )
  for (const bad of [{ preset: "unknown" }, { bonus: 0.1 }, { bonus: 31 }, { modifier: Infinity }])
    assert.throws(() => throwDice({ ...r, ...bad }))
})
test("Sin works on legacy tokens, remains explicit and resets without losing tracking", () => {
  const u = blank()
  const v = applyOperation(u, { counter: "sin", by: 1 }, false)
  assert.ok(badges(v.state).some((b) => b.marker === "sin"))
  assert.throws(() => read({ ...v, state: { ...v.state, sin: -1 } }))
  assert.throws(() => editField(v.state, undefined, { marker: "sin", by: -2 }))
  const { state } = editField(v.state, undefined, { marker: "sin", by: -1 })
  assert.ok(!badges(state).some((b) => b.marker === "sin"))
  assert.deepEqual(
    freshState({
      ...v.state,
      tracking: true,
      elevation: 3,
      condition: "Out of Action",
      used: ["x"],
      activated: true,
    }),
    { ...u.state, tracking: true },
  )
})
test("Growth is manual once per activation, including fireteams, and spells never debit other markers", () => {
  const run = { mode: "Fireteam" }
  const s = { ...blank().state, tracking: true, infection: 5, sin: 3 }
  const spread = { spread: true }
  const next = editField(s, run, spread)
  assert.equal(next.state.infection, 6)
  assert.throws(() => editField(s, next.run, spread))
  assert.throws(() => editField(s, { ...run, infectedAtStart: false }, spread))
  assert.throws(() => editField(s, { mode: "Command" }, spread))
  assert.throws(() => editField({ ...s, infection: 6 }, run, spread))
  const use = editField(s, run, { spell: "Ember" })
  assert.deepEqual(use.state, s)
  assert.deepEqual(editField(s, use.run, { spell: "Ember" }).run.spells, [])
})
test("Initiative, unknown statuses, morale, companions and corrections", () => {
  const rows = ["Standing", "Down", "Out of Action", null].map((condition, i) => ({
    name: String(i),
    state: condition ? { condition } : undefined,
    companion: i === 2,
  }))
  const c = census(rows)
  assert.deepEqual(
    [c.initiative, c.losses, c.morale, c.threshold, c.missing.length],
    [2, 2, 4, 2, 1],
  )
  const fixed = census(rows, { initiative: -1, morale: -1, losses: -1 })
  assert.deepEqual([fixed.initiative, fixed.morale, fixed.losses, fixed.threshold], [1, 3, 1, 2])
})
const plan = {
  ...createPlan("warband", "wis"),
  name: "Workshop",
  members: ["wish", "wisa", "wish"].map((template, i) => ({
    id: "m" + i,
    template,
    items: [],
    name: "Unit",
    fielded: true,
  })),
  bonds: [{ construct: "m0", alchemist: "m1" }],
}
test("Alchemist assignments survive templates and detach when deleted. Reject duplicates and reversed links", () => {
  const saved = parsePlan(JSON.parse(JSON.stringify(plan)))
  for (const p of [copyPlan(saved), createFromTemplate(asWarbandTemplate(saved), "New")]) {
    assert.deepEqual(p.bonds, [{ construct: p.members[0].id, alchemist: p.members[1].id }])
    assert.notEqual(p.bonds[0].construct, "m0")
    assert.equal(withoutMember(p, p.members[1].id).bonds.length, 0)
  }
  assert.throws(() =>
    parsePlan({ ...plan, bonds: [...plan.bonds, { construct: "m2", alchemist: "m1" }] }),
  )
  assert.throws(() => parsePlan({ ...plan, bonds: [{ construct: "m1", alchemist: "m0" }] }))
})
if (process.env.ARMOURY_FILE) {
  const catalog = parseCatalog(readFileSync(process.env.ARMOURY_FILE, "utf8"))
  if (catalog.units.some((u) => u.id === "wish"))
    test("All current lists have phase guidance. House of Wisdom and Court exceptions", () => {
      const book = { catalog, revision: "one" }
      verifyPlan(book, plan)
      for (const u of catalog.units) {
        assert.equal(guidance(u.faction, u.list).length, 3)
        if (["pri", "lus"].includes(u.list))
          assert.match(
            castingNote(compose(book, settingsFor(u), [], false).profile),
            u.list === "pri" ? /cannot contribute/ : /non-DEMONIC/,
          )
      }
    })
}
