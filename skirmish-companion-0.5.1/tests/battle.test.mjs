import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { catalog } from "./catalog.mjs"
import { applyOperation } from "../src/armoury.ts"
import { key } from "../src/model.ts"
import { assignment, createPlan, parsePlan, totals } from "../src/roster.ts"
import { emptyBattle, fieldReport, liveTokens, newForce, readBattle } from "../src/battle.ts"
const book = { revision: "v1", catalog }
const plan = {
  ...createPlan("warband", "test"),
  name: "Guard",
  ducats: 62,
  glory: 0,
  fieldStrength: 1,
  members: ["a", "b"].map((id, i) => ({
    name: "Twin",
    id,
    template: "guard",
    items: i ? ["blade"] : [],
    fielded: !i,
  })),
  fireteams: [{ first: "a", second: "b", source: "other" }],
}
test("Legacy reserves remain selectable and assignable, party limits use the selected IDs only", () => {
  const before = structuredClone(plan)
  assert.deepEqual(newForce(plan).members, ["a", "b"])
  const force = { ...newForce(plan), members: ["b"] }
  const r = fieldReport(book, plan, force)
  assert.deepEqual(r.force, { ducats: 65, glory: 1 })
  assert.equal(r.fielded, 1)
  assert.equal(r.selected[0].m.id, "b")
  assert.match(r.warnings.join(), /Fireteam 1 is split/)
  assert.match(r.warnings.join(), /Force exceeds 62 D/)
  assert.match(r.warnings.join(), /Force exceeds 0 G/)
  assert.deepEqual(totals(book, plan, true).warnings, [])
  assert.equal(assignment(book, plan, plan.members[1]).settings.link.member, "b")
  assert.deepEqual(plan, before)
  assert.equal(
    parsePlan({ ...plan, members: plan.members.map(({ fielded, ...m }) => m) }).members.length,
    2,
  )
  const all = fieldReport(book, plan, newForce(plan))
  assert.match(all.warnings.join(), /Field Strength exceeded/)
  assert.doesNotMatch(all.warnings.join(), /split/)
  assert.match(
    fieldReport(book, plan, { ...force, members: ["deleted"] }).warnings.join(),
    /left this roster/,
  )
})
test("Battle validates revisions, phase, references, unique sides, IDs and limits", () => {
  const f = newForce(plan)
  const b = { ...emptyBattle(), revision: "one", forces: [f], active: plan.id }
  assert.deepEqual(readBattle(structuredClone(b)), b)
  assert.deepEqual(readBattle(null), emptyBattle())
  for (const patch of [
    { turn: -1 },
    { phase: "bad" },
    { active: "missing" },
    { initiative: "bad" },
    { revision: "" },
    { forces: [f, f] },
    { forces: [{ ...f, members: ["a", "a"] }] },
    { forces: [{ ...f, glory: -1 }] },
  ])
    assert.throws(() => readBattle({ ...b, ...patch }))
})
test("Status is projected from the scene token only, respecting visibility, duplicates and reassignment", () => {
  const unit = applyOperation(undefined, assignment(book, plan, plan.members[1]), true, book)
  const link = unit.profile.kit.settings.link
  link.scope = "scene"
  link.token = "x"
  const item = {
    id: "x",
    layer: "CHARACTER",
    type: "IMAGE",
    visible: true,
    metadata: { [key]: unit },
  }
  const lookup = (items, gm = false) => liveTokens(items, gm).get(plan.id)?.get("b")
  assert.equal(lookup([item, { ...item, id: "copy" }]).id, "x")
  unit.state.blood = 3
  assert.equal(lookup([item]).state.blood, 3)
  item.visible = false
  assert.equal(lookup([item]), undefined)
  assert.equal(lookup([item], true).state.blood, 3)
  item.visible = true
  link.scope = "private"
  assert.equal(lookup([item], true), undefined)
  delete link.scope
  delete link.token
  assert.equal(lookup([item, { ...item, id: "two" }]), null)
})
if (process.env.ARMOURY_FILE) {
  const c = JSON.parse(readFileSync(process.env.ARMOURY_FILE))
  if (c.name.includes("0.3.5") || c.name.includes("0.3.6"))
    test("Updated private abilities, upgrades and spells provide explanations beyond their references", () => {
      for (const u of c.units)
        for (const l of u.abilities.split("\n").filter(Boolean)) {
          const [name, desc] = l.split(" | ")
          assert.ok(!name.includes(", ") && desc?.length > 14 && !/^See |^[A-Z]+ p\./.test(desc), l)
        }
      for (const o of c.items.filter((o) =>
        ["Faction Abilities & Spells", "Unit Upgrades"].includes(o.category),
      ))
        assert.ok(
          o.description.length > 9 && !/^(See |Limit:|[A-Z]+ p\.)/.test(o.description),
          o.name,
        )
    })
}
