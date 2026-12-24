import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { catalog } from "./catalog.mjs"
import { validate } from "../src/armoury.ts"
import { changedMembers } from "../src/linked.ts"
import { withoutMember } from "../src/fireteams.ts"
import {
  createPlan,
  parsePlan,
  asWarbandTemplate,
  copyMember,
  copyPlan,
  createFromTemplate,
  portablePlan,
  verifyPlan,
  totals,
  recruit,
} from "../src/roster.ts"

function roster(list, ...templates) {
  return {
    ...createPlan("warband", list),
    name: "Outriders",
    members: templates.map((template, i) => ({
      id: "m" + i,
      name: "Twin",
      template,
      items: [],
      fielded: true,
    })),
  }
}
const pair = (source = "regular", a = 0, b = 1) => ({ first: "m" + a, second: "m" + b, source })
const example = roster("test", "guard", "guard", "guard", "guard")
const book = { revision: "demo", catalog }
const plan = { ...example, fireteams: [pair("other"), pair("plutocracy", 3, 2)] }
test("Plan format 1 accepts legacy files, strips price injections and rejects broken pairs", () => {
  assert.deepEqual(parsePlan(example), example)
  const clean = verifyPlan(book, {
    ...plan,
    fireteams: [{ ...pair("other"), ducats: -400, fielded: false }],
  })
  assert.deepEqual(clean.fireteams, [pair("other")])
  assert.equal(totals(book, clean).roster.ducats, 240)
  assert.equal(changedMembers(example, clean).size, 0)
  for (const fireteams of [
    null,
    {},
    [null],
    [{}],
    [pair("missing")],
    [pair("regular", 0, 0)],
    [pair("regular", 1, 5)],
    [pair(), pair("other", 1, 2)],
    [pair(), pair("regular", 1, 0)],
  ]) {
    assert.throws(() => parsePlan({ ...plan, fireteams }), /fireteam/i)
  }
})
test("Copies remap both endpoints, individual models have no pairing, deletion leaves other teams alone", () => {
  assert.equal(copyMember(plan.members[0]).fireteams, undefined)
  const template = asWarbandTemplate(plan)
  const created = createFromTemplate(template, "Copy")
  for (const p of [copyPlan(plan), template, created]) {
    assert.deepEqual(
      p.fireteams.map((t) => [t.first, t.second]),
      [
        [p.members[0].id, p.members[1].id],
        [p.members[3].id, p.members[2].id],
      ],
    )
    assert.ok(p.members.every((m) => !plan.members.some((o) => o.id === m.id)))
    assert.deepEqual(parsePlan(JSON.parse(JSON.stringify(portablePlan(p)))), portablePlan(p))
  }
  assert.notEqual(created.fireteams[0].first, template.fireteams[0].first)
  const next = verifyPlan(book, { ...plan, ...withoutMember(plan, "m1") })
  assert.deepEqual(next.fireteams, [pair("plutocracy", 3, 2)])
  assert.equal(plan.fireteams.length, 2)
})
test("A paid team splits the surcharge by deployment without changing cached loadouts or the token profile", () => {
  const costed = { ...example, rosterDucats: 249, ducats: 184, fireteams: [pair("hound")] }
  costed.members = costed.members.map((m, i) => ({ ...m, fielded: i !== 1 }))
  const result = totals(book, costed)
  assert.equal(result.roster.ducats, 250)
  assert.equal(result.force.ducats, 185)
  assert.match(result.warnings.join(), /Roster exceeds/)
  assert.match(result.warnings.join(), /Force exceeds/)
  assert.equal(result.teams.partners.get("m1").fee, 5)
  assert.equal(recruit(book, costed, costed.members[0]).profile.ducats, "60")
  assert.equal(totals(book, { ...costed, fireteams: [] }).roster.ducats, 240)
})
test("Plutocracy is explicit and checks the second model's ELITE keyword", () => {
  const b = {
    ...book,
    catalog: { ...catalog, units: [{ ...catalog.units[0], keywords: "ELITE" }] },
  }
  const t = totals(b, plan)
  assert.match(t.teams.pairs[1].notes.join(), /campaign/)
  assert.match(t.teams.pairs[1].notes.join(), /non-ELITE/)
  assert.deepEqual(totals(book, { ...plan, campaign: true }).teams.pairs[1].notes, [])
})
const actual = process.env.ARMOURY_FILE && JSON.parse(readFileSync(process.env.ARMOURY_FILE))
if (actual?.units.some((u) => u.id === "reddog")) {
  const published = { revision: "v1", catalog: validate(actual) }
  const check = (p) => totals(published, verifyPlan(published, p))
  const item = (list, name) => actual.items.find((o) => o.list === list && o.name === name).id
  test("New Antioch, Prussia and Alamut have independent advisory quotas", () => {
    for (const [list, id, cap] of [
      ["na", "nay", 2],
      ["pru", "pruy", 3],
      ["ala", "alaz", 1],
    ]) {
      const p = roster(list, ...Array(2 * cap + 2).fill(id))
      p.fireteams = Array.from({ length: cap }, (_, i) => pair("regular", 2 * i, 2 * i + 1))
      const ok = check(p)
      assert.equal(ok.teams.cap, cap)
      assert.equal(ok.teams.warnings.length, 0)
      p.fireteams.push(pair("regular", cap * 2, cap * 2 + 1))
      assert.match(check(p).teams.warnings.join(), new RegExp("limit " + cap))
    }
  })
  test("Red Brigade distinguishes regular teams and Loyal Hound, even across a reserve split", () => {
    const p = roster("red", "redl", "redy", "reddog", "redy", "reddog", "redy", "reddog", "redy")
    p.members[2].fielded = false
    const base = check(p)
    p.fireteams = [pair(), pair("hound", 2, 3), pair("hound", 4, 5)]
    const t = check(p)
    assert.equal(t.teams.regular, 1)
    assert.deepEqual(t.teams.warnings, [])
    assert.equal(t.roster.ducats, base.roster.ducats + 20)
    assert.equal(t.force.ducats, base.force.ducats + 15)
    p.fireteams.push(pair("hound", 6, 7))
    assert.match(check(p).teams.warnings.join(), /Loyal Hound/)
    p.fireteams = [pair("hound", 2, 4)]
    assert.match(check(p).teams.pairs[0].notes.join(), /Trench Dog/)
  })
  test("Sworn Brethren uses the ELITE partner and its own slot. Faris lacks Concentrated Attack", () => {
    const p = { ...roster("na", "nas8b", "nal", "nay"), fireteams: [pair("sworn")] }
    const t = check(p).teams
    assert.deepEqual(t.pairs[0].notes, [])
    assert.equal(t.regular, 0)
    assert.equal(t.pairs[0].a.concentrated, false)
    assert.equal(t.pairs[0].b.concentrated, true)
    p.fireteams = [pair("sworn", 0, 2)]
    assert.match(check(p).teams.pairs[0].notes.join(), /ELITE/)
  })
  test("Enslaved Mind and Loyal Beast use loadout costs exactly once. A companion counts with the handler", () => {
    const p = roster("wis", "wish", "wisa")
    p.fireteams = [pair("mind")]
    const base = check(p)
    assert.match(base.teams.pairs[0].notes.join(), /Enslaved Mind/)
    p.members[0].items = [item("wis", "Enslaved Mind")]
    const linked = check(p)
    assert.equal(linked.roster.ducats, base.roster.ducats + 10)
    assert.deepEqual(linked.teams.pairs[0].notes, [])
    const band = { ...roster("tp", "prophet", "nun"), campaign: true, fieldStrength: 2 }
    band.members[0].items = [item("tp", "Trench Companion"), item("tp", "Loyal Beast")]
    const result = check(band)
    assert.equal(result.teams.bonded.length, 1)
    assert.equal(result.fielded, 3)
    assert.equal(result.roster.glory, 2)
    assert.match(result.warnings.join(), /Field Strength/)
    band.members[0].fielded = false
    assert.equal(check(band).fielded, 1)
    band.fireteams = [pair("other")]
    assert.match(check(band).teams.pairs[0].notes.join(), /Loyal Beast/)
  })
}
