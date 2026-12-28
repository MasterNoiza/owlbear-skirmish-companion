import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { availableStarters, starters, starterPlan } from "../src/starters.ts"
import { createFromTemplate, totals, verifyPlan } from "../src/roster.ts"
import { parseCatalog } from "../src/armoury.ts"

test("Independent copies of six starter rosters retain their own team links", () => {
  assert.equal(new Set(starters.map((s) => s.list)).size, 6)
  assert.deepEqual(availableStarters({ units: [], items: [] }), [])
  for (const s of starters) {
    const source = { ...starterPlan(s), asTemplate: true }
    const copy = createFromTemplate(source, "New group")
    assert.notEqual(copy.id, source.id)
    assert.equal(copy.asTemplate, undefined)
    const ids = new Set(copy.members.map((m) => m.id))
    assert.equal(ids.size, s.models.length)
    assert.ok(source.members.every((m) => !ids.has(m.id)))
    for (const t of copy.fireteams ?? []) assert.ok(ids.has(t.first) && ids.has(t.second))
    copy.members[0].items.pop()
    assert.deepEqual(source.members[0].items, s.models[0].slice(2))
  }
})

const path = process.env.ARMOURY_FILE
test(
  "Starter roster references, budgets, field strength, pairs and equipment in the published catalogue",
  { skip: !path },
  () => {
    const catalog = parseCatalog(readFileSync(path, "utf8"))
    const book = { catalog, revision: "1" }
    const choices = availableStarters(catalog)
    if (catalog.name.includes("0.3.6") && catalog.units.length > 200)
      assert.equal(choices.length, 6)
    for (const s of choices) {
      const plan = verifyPlan(book, JSON.parse(JSON.stringify(starterPlan(s))))
      const r = totals(book, plan)
      assert.deepEqual(r.roster, { ducats: 700, glory: 0 }, s.name)
      assert.ok(plan.members.length <= plan.fieldStrength && plan.members.every((m) => m.fielded))
      assert.deepEqual(r.warnings, [], s.name)
      assert.deepEqual(
        r.rows.flatMap((t) => t.result.warnings),
        [],
        s.name,
      )
      assert.deepEqual(
        r.teams.pairs.flatMap((t) => t.notes),
        [],
        s.name,
      )
      assert.equal(r.teams.pairs.length, s.list === "na" ? 2 : 0)
    }
  },
)
