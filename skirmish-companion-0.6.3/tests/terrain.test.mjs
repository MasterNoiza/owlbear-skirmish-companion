import test from "node:test"
import assert from "node:assert/strict"
import {
  newProfile,
  finishProfile,
  finishPiece,
  bind,
  readPiece,
  validateBook,
  validatePiece,
  validateProfile,
  terrainKey,
  measurementText,
  propScale,
  miniInches,
  quarter,
} from "../src/terrain.ts"
function sample() {
  const p = newProfile()
  p.name = "Trench"
  p.points.push({ letter: "D", name: "Parapet", value: 0.75, min: 0.5, max: 2, editable: false })
  return p
}
test("Terrain values are signed quarter inches with independent constraints", () => {
  for (const v of [0, 0.25, -0.25, 1.5, -12.75]) assert.ok(quarter(v))
  for (const v of [null, NaN, Infinity, "1", 0.33, -0.1]) assert.equal(quarter(v), false)
  const p = sample()
  assert.throws(() => validateProfile({ ...p, width: 0 }))
  assert.throws(() => validateProfile({ ...p, points: [p.points[0], p.points[0]] }))
  assert.throws(() => validateProfile({ ...p, points: [{ ...p.points[0], min: 0 }] }))
  const b = bind(p, "a")
  assert.deepEqual(measurementText(b), ["A -1″", "D 0.75″"])
  b.values.A = -1.25
  assert.equal(validatePiece(b).values.D, 0.75)
  b.values.D = 2.25
  assert.throws(() => validatePiece(b))
})
test("Terrain library round-trip, snapshots and independent native copies", () => {
  const profile = sample()
  const book = { version: 1, profiles: [profile] }
  assert.deepEqual(validateBook(JSON.parse(JSON.stringify(book))), book)
  assert.throws(() => validateBook({ version: 1, profiles: [profile, profile] }))
  assert.throws(() => validateBook({ version: 2, profiles: [] }))
  const initial = bind(profile, "a")
  initial.status = "Available"
  profile.points[0].value = -2
  const item = { type: "IMAGE", layer: "PROP", id: "a", metadata: { [terrainKey]: initial } }
  assert.equal(readPiece(item).values.A, -1)
  assert.equal(readPiece({ ...item, id: "b" }).status, "Stored")
  assert.equal(readPiece(item).status, "Available")
  assert.equal(readPiece({ ...item, layer: "CHARACTER" }), undefined)
})
test("Terrain fits arbitrary PNG sizes at one inch per cell and preserves flips", () => {
  for (const dpi of [100, 150, 300]) {
    const image = { width: 1536, height: 512 }
    const s = propScale({ grid: { dpi }, image, scale: { x: -1, y: 1 } }, sample())
    assert.equal((image.width * s.x) / dpi, -6)
    assert.equal((image.height * s.y) / dpi, 2)
  }
  assert.equal(miniInches("35 mm"), "1.38″")
  assert.equal(miniInches("25,4mm"), "1.00″")
  assert.equal(miniInches("1″"), "")
})

test("Decimal drafts are parsed only for editing, without rounding or relaxing JSON validation", () => {
  const p = sample()
  const draft = {
    ...p,
    length: "3,25",
    width: ".50",
    points: [{ ...p.points[0], value: "-1.25", min: "-1,50", max: "" }],
  }
  const result = finishProfile(draft)
  assert.equal(result.length, 3.25)
  assert.equal(result.width, 0.5)
  assert.equal(result.points[0].min, -1.5)
  assert.equal(result.points[0].max, undefined)
  assert.throws(() => validateProfile(draft))
  const piece = bind(result, "a")
  assert.equal(finishPiece({ ...piece, values: { A: "-,25" } }).values.A, -0.25)
  for (const A of [
    "",
    "-",
    "3,",
    ".",
    "2,5.0",
    "1e2",
    "0x10",
    "0.33",
    "0.25000000000000001",
    "-1.75",
    "10000.25",
  ]) {
    assert.throws(() => finishPiece({ ...piece, values: { A } }))
  }
  assert.throws(() => finishProfile({ ...draft, points: [{ ...draft.points[0], max: "-" }] }))
})
