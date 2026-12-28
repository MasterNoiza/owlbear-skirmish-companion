import test from "node:test"
import assert from "node:assert/strict"
import { blank, change, read, badges, parseHeight, conditions, counters } from "../src/model.ts"

test("all counters stop at zero, no rules cap, tracking hides without resetting", () => {
  let u = blank()
  assert.equal(badges(u.state).length, 3)
  u = change(u, { toggle: "tracking" })
  assert.equal(badges(u.state).length, 3)
  for (const counter of counters) {
    u = change(u, { counter, by: -1 })
    assert.equal(u.state[counter], 0)
    for (let i = 0; i < 100; i++) u = change(u, { counter, by: 1 })
    assert.equal(u.state[counter], 100)
  }
  assert.deepEqual(
    badges(u.state)
      .slice(0, 3)
      .map((b) => [b.marker, b.text]),
    counters.map((c) => [c, "100"]),
  )
  u = change(u, { toggle: "tracking" })
  assert.equal(badges(u.state).length, 5)
  assert.equal(change(u, { toggle: "tracking" }).state.infection, 100)
  assert.equal(u.state.condition, "Standing")
})

test("copy keeps initial state and profile, changes stay independent", () => {
  const original = change(blank("Test"), { toggle: "activated" })
  let copy = read(JSON.parse(JSON.stringify(original)))
  assert.deepEqual(copy, original)
  for (const condition of [...conditions, "Standing"]) {
    copy = change(copy, { condition })
    assert.equal(copy.state.condition, condition)
    assert.equal(copy.state.activated, true)
  }
  copy = change(copy, { elevation: -1.25 })
  copy = change(copy, { counter: "blood", by: 1 })
  copy = change(copy, { previous: copy.profile, profile: { ...copy.profile, model: "B" } })
  assert.equal(copy.state.elevation, -1.25)
  assert.equal(copy.state.blood, 1)
  assert.equal(original.state.elevation, 0)
  assert.equal(original.state.blood, 0)
  assert.equal(original.profile.model, "")
})

test("decimal height input and invalid numbers", () => {
  for (const value of ["-1.5", " -1,5 "]) assert.equal(parseHeight(value), -1.5)
  for (const value of ["", "1.2.3", "NaN", "Infinity", "4 cm"]) assert.throws(() => parseHeight(value))
})

test("schema validation and stale profile protection", () => {
  const u = blank("Guard")
  assert.equal(read(undefined), undefined)
  for (const v of [
    null,
    {},
    { ...u, version: 2 },
    { ...u, profile: { ...u.profile, weapons: [{}] } },
    ...[
      { blood: -1 },
      { blood: 1.5 },
      { elevation: Infinity },
      { tracking: "on" },
      { condition: "Dead" },
    ].map((p) => ({ ...u, state: { ...u.state, ...p } })),
  ])
    assert.throws(() => read(v))
  assert.throws(() => change(u, { profile: u.profile }))
  assert.throws(() => change(undefined, { profile: blank().profile }))
  assert.throws(() => change(u, { profile: u.profile, previous: blank("Old").profile }))
  assert.deepEqual(change(undefined, { profile: u.profile }), u)
})

test("elevation stays visible at zero and shows signed fractional inches", () => {
  for (const [elevation, text] of [
    [0, "0″"],
    [-1.75, "−1.75″"],
    [2.5, "+2.5″"],
  ]) {
    const unit = change(blank(), { elevation })
    assert.equal(badges(unit.state).at(-1).text, "△ " + text)
  }
})

test("model height is independent of elevation and compatible with older profiles", () => {
  const saved = blank("Sentry")
  delete saved.profile.modelHeight
  saved.state.elevation = -2.5
  const loaded = read(saved)
  assert.equal(loaded.profile.modelHeight, "")
  assert.ok(!("modelHeight" in saved.profile))
  const edited = change(loaded, {
    previous: loaded.profile,
    profile: { ...loaded.profile, modelHeight: "38 mm" },
  })
  const copy = read(JSON.parse(JSON.stringify(edited)))
  assert.equal(copy.profile.modelHeight, "38 mm")
  assert.equal(copy.state.elevation, -2.5)
  assert.equal(change(copy, { elevation: 3 }).profile.modelHeight, "38 mm")
  assert.throws(() => read({ ...saved, profile: { ...saved.profile, modelHeight: 42 } }))
})

test("infection badge requires tracking and a positive count", () => {
  let unit = blank()
  const labels = () => badges(unit.state).map(({ text }) => text)
  unit = change(unit, { toggle: "tracking" })
  assert.deepEqual(labels(), ["ST", "○", "△ 0″"])
  unit = change(unit, { counter: "infection", by: 1 })
  assert.equal(labels()[0], "1")
  assert.equal(badges(unit.state)[0].marker, "infection")
  unit = change(unit, { toggle: "tracking" })
  assert.equal(labels()[0], "ST")
  unit = change(unit, { toggle: "tracking" })
  assert.equal(labels()[0], "1")
  assert.equal(badges(unit.state)[0].marker, "infection")
  unit = change(unit, { counter: "infection", by: -1 })
  assert.equal(labels()[0], "ST")
  assert.equal(unit.state.tracking, true)
})

test("pre-0.1.5 armor stays in equipment until explicitly moved", () => {
  const legacy = blank("Guard")
  legacy.profile.equipment = [{ Name: "Mail", Description: "Heavy", "Values / costs": "12" }]
  legacy.profile.armour = "−3"
  delete legacy.profile.armor
  const loaded = read(legacy)
  assert.deepEqual(loaded.profile.armor, [])
  assert.deepEqual(loaded.profile.equipment, legacy.profile.equipment)
  assert.ok(!("armor" in legacy.profile))
  const profile = {
    ...loaded.profile,
    armor: [{ ...loaded.profile.equipment[0], "Injury modifier": "−1", Keywords: "Heavy" }],
    equipment: [],
  }
  const saved = change(loaded, { profile, previous: loaded.profile })
  assert.deepEqual(read(JSON.parse(JSON.stringify(saved))).profile, profile)
  assert.equal(saved.profile.armour, "−3")
  assert.throws(() =>
    read({ ...legacy, profile: { ...profile, armor: [{ Name: "Mail", Keywords: 2 }] } }),
  )
})
