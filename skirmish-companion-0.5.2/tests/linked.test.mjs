import test from "node:test"
import assert from "node:assert/strict"
import { catalog } from "./catalog.mjs"
import { assignment, createPlan } from "../src/roster.ts"
import { applyOperation } from "../src/armoury.ts"
import { changedMembers, equip, replaceChoices, matchesSource } from "../src/linked.ts"

const book = { revision: "current", catalog }
const m = { id: "west", name: "West", template: "guard", items: [], fielded: true }
const p = { ...createPlan("warband", "test"), name: "Watch", members: [m, { ...m, id: "east" }] }
const linked = assignment(book, p, m)
linked.settings.stats.modelHeight = "43 mm"
linked.settings.prices.blade = { ducats: 9, glory: 1 }
linked.settings.adjustments.ducats = -3
const placed = applyOperation(undefined, linked, true, book)
Object.assign(placed.state, {
  blood: 2,
  activated: true,
  tracking: true,
  elevation: -1.25,
  condition: "Down",
})
const equipped = { ...m, items: ["blade", "blade"] }
test("Both directions preserve model identity, quantities, approved overrides and battle state", () => {
  const u = equip(placed, m, equipped, book)
  assert.equal(u.profile.modelHeight, "43 mm")
  assert.equal(u.profile.ducats, "75")
  assert.deepEqual(u.profile.kit.settings, placed.profile.kit.settings)
  assert.deepEqual(u.state, placed.state)
  assert.deepEqual(placed.profile.kit.ids, [])
  const mirrored = replaceChoices(p, u, book, [])
  assert.deepEqual(mirrored.members, [equipped, p.members[1]])
  assert.equal(replaceChoices(mirrored, u, book, []), mirrored)
  assert.equal(changedMembers(p, mirrored).size, 1)
  assert.equal(equip(u, m, equipped, book), u)
})
test("Reject conflicting edits, stale catalogue, incompatible items and template substitutions", () => {
  const other = { ...m, items: ["blade"] }
  const u = equip(placed, m, other, book)
  assert.throws(() => equip(u, m, equipped, book), /differs/)
  assert.throws(() => replaceChoices(p, u, book, ["blade", "blade"]), /elsewhere/)
  assert.throws(() => equip(placed, m, { ...m, items: ["other"] }, book), /Different faction/)
  assert.throws(() => equip(placed, m, { ...m, template: "other" }, book), /type changed/)
  assert.throws(() => equip(placed, m, equipped, { ...book, revision: "later" }), /review/)
  assert.equal(changedMembers(p, { ...p, members: [{ ...m, fielded: false }] }).size, 0)
})
test("Scoped links isolate native copies, another browser owner and the other library", () => {
  const legacy = { band: p.id, member: m.id }
  const local = { ...legacy, scope: "private", owner: "me", token: "a" }
  assert.equal(matchesSource(local, "a", false, "me", true), true)
  assert.equal(matchesSource(local, "b", false, "me", false), false)
  assert.equal(matchesSource(local, "a", false, "other", true), false)
  assert.equal(matchesSource(local, "a", true, "me", true), false)
  assert.equal(matchesSource(legacy, "a", true, "other", true), true)
  assert.equal(matchesSource(legacy, "a", false, "me", true), false)
  assert.equal(matchesSource(legacy, "a", false, "me", false), true)
})
