import test from "node:test"
import assert from "node:assert/strict"
import { catalog, guard, blade } from "./catalog.mjs"
import { applyOperation, compose, settingsFor, validate } from "../src/armoury.ts"
import { battlekit } from "../src/battlekit.ts"
import { assignment, createPlan, recruit } from "../src/roster.ts"
import { equip, replaceChoices } from "../src/linked.ts"
import { read } from "../src/model.ts"

function book(mods = {}, unit = {}) {
  const items = [
    { ...catalog.items[0], minBase: "40", armourModifier: "-1" },
    { ...blade, setMovement: "8″ Flying", setRanged: "+2 DICE", ...mods },
    {
      ...blade,
      name: "Training",
      id: "training",
      minBase: "35",
      addMovement: "-1,5",
      addMelee: "1",
      addRanged: "−1",
      removeKeywords: "watch",
      grantKeywords: "FLYING, flying",
      removeAbilities: "Scout",
    },
  ]
  return {
    revision: "v1",
    catalog: validate({ ...catalog, units: [{ ...guard, ...unit }], items }),
  }
}
const settings = settingsFor(guard)

test("Model changes include fixed equipment, apply replacements before bonuses and reset on removal", () => {
  const b = book()
  for (const ids of [
    ["blade", "training"],
    ["training", "blade"],
  ]) {
    const { profile: p, cost } = compose(b, settings, ids, false)
    assert.equal(p.movement, "6.5″ Flying")
    assert.equal(p.melee, "+2 DICE")
    assert.equal(p.ranged, "+1 DICE")
    assert.equal(p.base, "40mm")
    assert.deepEqual(cost, { ducats: 70, glory: 2 })
    assert.deepEqual(
      p.keywords.map((k) => k.Name.toUpperCase()),
      ["FLYING"],
    )
    assert.equal(p.abilities.length, 0)
    assert.match(p.modifierNotes.join(), /Training removes Scout/)
  }
  const { profile } = compose(b, settings, [], false)
  assert.equal(profile.movement, "6″")
  assert.equal(profile.abilities[0].Name, "Scout")
  assert.equal(profile.keywords[0].Name, "WATCH")
  assert.equal(compose(book({}, { base: "50mm" }), settings, [], false).profile.base, "50mm")
})

test("Unparseable stats and competing replacements remain visible for manual review", () => {
  const b = book({}, { base: "25 × 50mm", melee: "Special" })
  const { profile, warnings } = compose(b, settings, ["training"], false)
  assert.equal(profile.base, "25 × 50mm")
  assert.equal(profile.melee, "Special")
  assert.match(warnings.join(), /Check base manually/)
  assert.match(warnings.join(), /Check manually/)
  b.catalog.items[2].setRanged = "+3 DICE"
  const clash = compose(b, settings, ["training", "blade"], false)
  assert.match(clash.warnings.join(), /Conflicting replacements/)
})

test("GM final values survive player loadout changes and saved snapshots", () => {
  const b = book()
  const gm = {
    ...settings,
    stats: { base: "25mm", melee: "+4 DICE" },
    finalArmour: "-4",
    keywordOverride: "",
  }
  const op = { revision: "v1", select: ["training"], settings: gm }
  const u = read(JSON.parse(JSON.stringify(applyOperation(undefined, op, true, b))))
  assert.throws(() => applyOperation(u, { ...op, previous: u.profile }, false, b), /GM/)
  const v = applyOperation(u, { revision: "v1", select: [], previous: u.profile }, false, b)
  for (const p of [u.profile, v.profile]) {
    assert.equal(p.melee, "+4 DICE")
    assert.equal(p.base, "25mm")
    assert.deepEqual(p.keywords, [])
    assert.match(p.modifierNotes.join(), /GM override/)
    assert.equal(battlekit(p).armour, "−4")
    assert.match(battlekit(p).warnings.join(), /exceeds 3/)
  }
})

test("Reject defective modifier data on import or save", () => {
  for (const patch of [
    { minBase: "0" },
    { addMovement: "5mm" },
    { addRanged: 1 },
    { grantKeywords: [] },
  ])
    assert.throws(() => book(patch), /Invalid/)
  assert.throws(() => compose(book(), { ...settings, finalArmour: "−2.5" }, [], true), /Invalid/)
})

test("Linked roster and token rebuild the same profile in both directions", () => {
  const b = book()
  const member = { id: "one", name: "West", template: "guard", items: ["blade"], fielded: true }
  const plan = { ...createPlan("warband", "test"), name: "Watch", members: [member] }
  const u = applyOperation(undefined, assignment(b, plan, member), true, b)
  const next = { ...member, items: ["blade", "training"] }
  const equipped = equip(u, member, next, b)
  assert.equal(equipped.profile.movement, "6.5″ Flying")
  assert.deepEqual(equipped.profile.modifierNotes, recruit(b, plan, next).profile.modifierNotes)
  const changed = applyOperation(
    equipped,
    { revision: b.revision, select: [], previous: equipped.profile },
    false,
    b,
  )
  const edited = replaceChoices({ ...plan, members: [next] }, changed, b, next.items)
  const result = recruit(b, edited, edited.members[0])
  assert.equal(result.profile.movement, guard.movement)
  assert.deepEqual(result.profile.modifierNotes, changed.profile.modifierNotes)
})
