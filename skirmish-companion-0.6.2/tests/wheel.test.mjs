import test from "node:test"
import assert from "node:assert/strict"
import { blank, change, read } from "../src/model.ts"
import { uses, wheelProfile, wheelName } from "../src/usage.ts"
import { editField, freshState } from "../src/field.ts"

function occupied() {
  const u = blank("Anchorite Shrine")
  u.profile.armour = "-3"
  u.profile.keywords = ["TOUGH", "NEGATE SHRAPNEL", "FEAR"].map((Name) => ({ Name }))
  u.profile.abilities = [{ Name: wheelName }]
  u.state.blessing = 2
  const use = uses(u.profile).find((r) => r.name === wheelName).id
  return read(JSON.parse(JSON.stringify(change(u, { use, spent: true }))))
}
for (const mode of ["card", "battle"])
  test("Wheel injury sequence via " + mode, () => {
    let u = occupied()
    const hit = (condition) => {
      u =
        mode === "card"
          ? change(u, { condition })
          : { ...u, state: editField(u.state, undefined, { condition }).state }
    }
    const p = wheelProfile(u.profile, u.state)
    assert.equal(p.armour, "0")
    assert.deepEqual(p.keywords, [{ Name: "FEAR" }])
    hit("Down")
    hit("Down")
    assert.equal(u.state.blood, 2)
    assert.equal(u.state.condition, "Standing")
    hit("Out of Action")
    assert.equal(u.state.blood, 0)
    assert.equal(u.state.blessing, 2)
    assert.equal(u.state.condition, "Standing")
    assert.equal(u.state.wheel, undefined)
    assert.equal(wheelProfile(u.profile, u.state).armour, "-3")
    assert.equal(u.profile.keywords.length, 3)
    assert.equal(u.state.used.length, 1)
    hit("Out of Action")
    assert.equal(u.state.condition, "Out of Action")
  })
test("Wheel clears on reset and profile replacement", () => {
  const u = occupied()
  assert.equal(freshState(u.state).wheel, undefined)
  assert.equal(change(u, { resetUses: true }).state.wheel, undefined)
  assert.equal(
    change(u, { previous: u.profile, profile: blank("Guard").profile }).state.wheel,
    undefined,
  )
})
