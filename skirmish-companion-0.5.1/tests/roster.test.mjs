import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { catalog } from "./catalog.mjs"
import {
  asWarbandTemplate,
  createFromTemplate,
  isActiveWarband,
  modelChoices,
  portablePlan,
  assignment,
  copyMember,
  copyPlan,
  createPlan,
  parsePlan,
  totals,
  verifyPlan,
} from "../src/roster.ts"
import { applyOperation, validate } from "../src/armoury.ts"
import { blank, read } from "../src/model.ts"

const book = { revision: "demo", catalog }
const member = { id: "one", name: "West", template: "guard", items: ["blade"], fielded: true }
const plan = {
  ...createPlan("warband", "test"),
  name: "Watch",
  members: [member, { ...copyMember(member), fielded: false }],
  rosterDucats: 90,
  ducats: 80,
  fieldStrength: 1,
  glory: 0,
}
test("Roster includes reserves once, force excludes them. Campaign Glory is a resource.", () => {
  const result = totals(book, verifyPlan(book, plan))
  assert.deepEqual(result.roster, { ducats: 130, glory: 2 })
  assert.deepEqual(result.force, { ducats: 65, glory: 1 })
  assert.equal(result.warnings.length, 2)
  assert.equal(totals(book, { ...plan, campaign: true }).warnings.length, 1)
  const duplicate = copyPlan(plan)
  assert.notEqual(duplicate.id, plan.id)
  assert.notEqual(duplicate.members[0].id, member.id)
  duplicate.members[0].items.pop()
  assert.equal(totals(book, duplicate).roster.ducats, 125)
  assert.equal(totals(book, plan).roster.ducats, 130)
})
test("Versioned plans reject stale, malformed or mismatched references and ignore price injections", () => {
  assert.deepEqual(verifyPlan(book, JSON.parse(JSON.stringify(plan))), plan)
  for (const changes of [
    { version: 2 },
    { list: "missing" },
    { members: [member, member] },
    { kind: "template" },
    { ducats: -1 },
    { name: " " },
    { members: [{ ...member, items: ["other"] }] },
    { members: [{ ...member, items: ["missing"] }] },
  ]) {
    assert.throws(() => verifyPlan(book, { ...plan, ...changes }))
  }
  const forged = {
    ...member,
    settings: { prices: { blade: { ducats: 1, glory: 0 } } },
    profile: blank("Fake").profile,
  }
  const clean = verifyPlan(book, { ...plan, kind: "template", members: [forged] })
  assert.deepEqual(clean.members, [member])
  assert.equal(totals(book, clean).roster.ducats, 65)
  assert.ok(totals({ ...book, catalog: { ...catalog, items: [] } }, plan).incomplete)
})
test("GM assignment preserves current battle values, links and height. Snapshot stays independent.", () => {
  const u = blank("Old")
  u.profile.modelHeight = "32mm"
  const op = assignment(book, plan, member, u.profile)
  assert.equal(assignment(book, plan, plan.members[1]).settings.link.member, plan.members[1].id)
  assert.throws(() => applyOperation(u, op, false, book))
  assert.throws(() => applyOperation(u, op, true, { ...book, revision: "new" }))
  const different = structuredClone(u)
  different.profile.model = "Changed"
  assert.throws(() => applyOperation(different, op, true, book))
  u.state.blood = 3
  u.state.elevation = -1.5
  const a = read(applyOperation(u, op, true, book))
  assert.deepEqual(a.state, u.state)
  assert.equal(a.profile.modelHeight, "32mm")
  assert.equal(a.profile.warband, plan.name)
  assert.deepEqual(a.profile.kit.settings.link, { band: plan.id, member: member.id })
  const b = applyOperation(
    a,
    { revision: book.revision, select: [], previous: a.profile },
    false,
    book,
  )
  assert.equal(b.profile.ducats, "60")
  assert.equal(a.profile.ducats, "65")
  assert.deepEqual(b.profile.kit.settings.link, a.profile.kit.settings.link)
  assert.deepEqual(member.items, ["blade"])
})
test("Unit and item caps include reserves and allow saving over budget", () => {
  const c = structuredClone(catalog)
  c.units[0].note = "Roster 0-1."
  c.items[1].note = "Limit: 1"
  const limited = { ...book, catalog: c }
  const t = totals(limited, verifyPlan(limited, plan))
  assert.equal(t.warnings.filter((w) => w.includes("limit 1")).length, 2)
})
if (process.env.ARMOURY_FILE)
  test("Test factions, fifth Nun, Legionnaire ratio and list costs", () => {
    const real = {
      revision: "real",
      catalog: validate(JSON.parse(readFileSync(process.env.ARMOURY_FILE, "utf8"))),
    }
    const nun = { ...member, template: "nun", items: [] }
    const tp = { ...plan, list: "tp", members: Array.from({ length: 5 }, () => copyMember(nun)) }
    const summary = totals(real, verifyPlan(real, tp))
    assert.equal(summary.roster.ducats, 300)
    assert.ok(summary.warnings.some((w) => w.includes("limit 4")))
    const trooper = { ...member, template: "trooper", items: [] }
    const hl = { ...plan, list: "hl", members: [{ ...trooper, items: ["legion-melee"] }] }
    assert.ok(totals(real, verifyPlan(real, hl)).warnings.some((w) => w.includes("Legionnaires")))
    hl.members.push(copyMember(trooper))
    assert.equal(
      totals(real, hl).warnings.some((w) => w.includes("Legionnaires")),
      false,
    )
  })

test("Field Strength and Threshold use only the deployed force", () => {
  const forceOnly = { ...plan, rosterDucats: null, glory: null }
  assert.deepEqual(totals(book, forceOnly).warnings, [])
  const over = totals(book, {
    ...forceOnly,
    members: plan.members.map((m) => ({ ...m, fielded: true })),
  })
  assert.ok(over.warnings.some((w) => w.includes("Field Strength")))
  assert.ok(over.warnings.some((w) => w.includes("Force exceeds 80 D")))
})
if (process.env.ARMOURY_FILE)
  test("Artillery Witch threshold and required leader use the correct list", () => {
    const real = {
      revision: "real",
      catalog: validate(JSON.parse(readFileSync(process.env.ARMOURY_FILE, "utf8"))),
    }
    const witch = { ...member, template: "witch", items: [] }
    const hl = { ...plan, list: "hl", ducats: 999, members: [witch, copyMember(witch)] }
    const result = totals(real, verifyPlan(real, hl))
    assert.ok(result.warnings.some((w) => w.includes("Artillery Witch")))
    assert.ok(result.warnings.some((w) => w.includes("Heretic Priest")))
    hl.ducats = 1000
    assert.ok(!totals(real, hl).warnings.some((w) => w.includes("Artillery Witch")))
  })

test("Warband template preserves roster settings and keeps assignments separate", () => {
  const source = { ...plan, campaign: true }
  const t = verifyPlan(book, asWarbandTemplate(source))
  assert.equal(isActiveWarband(t), false)
  assert.deepEqual(parsePlan(JSON.parse(JSON.stringify(t))), t)
  assert.throws(() => assignment(book, t, t.members[0]))
  assert.throws(() => parsePlan({ ...t, kind: "template", members: [member] }))
  assert.equal(portablePlan(t).asTemplate, undefined)
  const a = createFromTemplate(t, "Alpha")
  const b = createFromTemplate(t, "Beta")
  assert.ok(isActiveWarband(a))
  const withoutIds = ({ id, name, members, ...props }) => ({
    ...props,
    members: members.map(({ id, ...m }) => m),
  })
  assert.deepEqual(withoutIds(a), withoutIds(source))
  const ids = [source, t, a, b].flatMap((p) => [p.id, ...p.members.map((m) => m.id)])
  assert.equal(new Set(ids).size, ids.length)
  b.members[0].items.pop()
  assert.deepEqual(a.members[0].items, t.members[0].items)
  assert.deepEqual(t.members[0].items, ["blade"])
  assert.equal(modelChoices([a, b, t], "test").length, 2)
  assert.equal(modelChoices([a, b, t], "other").length, 0)
})
