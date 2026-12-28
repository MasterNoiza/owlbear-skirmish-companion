import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { blank, read, change } from "../src/model.ts"
import { uses } from "../src/usage.ts"
import { applyOperation, compose, settingsFor, validate } from "../src/armoury.ts"
import { createPlan, parsePlan, copyPlan, budgetLimits, totals, verifyPlan } from "../src/roster.ts"
import { catalog, guard, blade } from "./catalog.mjs"

test("Spent markers belong to a single token, not its profile, and reset independently", () => {
  const a = blank("Test")
  a.profile.abilities = [{ Name: "Signal", Once: "yes" }]
  a.profile.weapons = [
    { Name: "Dust", Keywords: "Flying, consumable" },
    { Name: "Dust", Keywords: "CONSUMABLE" },
  ]
  a.profile.keywords = [{ Name: "TOUGH" }]
  a.state.blood = 3
  const ids = uses(a.profile).map((r) => r.id)
  assert.equal(new Set(ids).size, 4)
  let marked = applyOperation(a, { use: ids[3], spent: true }, false)
  marked = applyOperation(marked, { use: ids[3], spent: true }, false)
  assert.deepEqual(marked.state.used, [ids[3]])
  assert.equal(a.state.used, undefined)
  assert.deepEqual(marked.profile, a.profile)
  const copy = read(structuredClone(marked))
  assert.deepEqual(change(copy, { use: ids[3], spent: false }), a)
  assert.deepEqual(change(marked, { resetUses: true }), a)
  assert.deepEqual(copy.state.used, [ids[3]])
  assert.throws(() => applyOperation(marked, { use: "unknown", spent: true }, false))
  assert.throws(() => applyOperation(marked, { use: ids[0], spent: 1 }, false))
  assert.throws(() => read({ ...a, state: { ...a.state, used: [1] } }))
})
test("Rebuilding a loadout keeps unrelated spent entries, discards removed gear and clears on reassigning", () => {
  const u = { ...guard, abilities: "*Signal | Once\nMarch | Every turn" }
  const b = {
    revision: "v1",
    catalog: validate({
      ...catalog,
      units: [u],
      items: [...catalog.items, { ...blade, id: "stone", name: "Stone", once: true }],
    }),
  }
  const assign = (items, member, previous) =>
    applyOperation(
      previous,
      {
        settings: { ...settingsFor(u), link: { band: "b", member } },
        revision: "v1",
        select: items,
        previous: previous?.profile,
      },
      true,
      b,
    )
  let current = assign(["stone"], "m")
  const ids = uses(current.profile).map((r) => r.id)
  assert.equal(ids.length, 2)
  for (const use of ids) current = applyOperation(current, { use, spent: true }, false)
  const old = structuredClone(current)
  delete old.profile.weapons[0].Source
  old.state.used = uses(old.profile).map((r) => r.id)
  assert.notDeepEqual(old.state.used, ids)
  assert.deepEqual(assign(["stone"], "m", old).state.used, ids)
  const next = applyOperation(
    current,
    { select: ["blade", "stone"], revision: "v1", previous: current.profile },
    false,
    b,
  )
  assert.deepEqual(next.state.used, ids)
  assert.deepEqual(assign(["blade"], "m", next).state.used, [ids[0]])
  assert.equal(assign(["stone"], "other", next).state.used, undefined)
})
test("Papal limits are opt-in, reversible and idempotent on copy and JSON roundtrip", () => {
  const p = {
    ...createPlan("warband", "pap"),
    name: "Guard",
    ducats: 700,
    rosterDucats: 900,
    glory: 0,
  }
  assert.equal(budgetLimits(p).ducats, 700)
  const special = parsePlan({ ...p, specialistForce: true })
  const copy = parsePlan(JSON.parse(JSON.stringify(copyPlan(special))))
  assert.deepEqual(budgetLimits(copy), { ducats: 500, rosterDucats: 700, glory: 11 })
  assert.equal(copy.ducats, 700)
  assert.equal(budgetLimits({ ...copy, glory: null }).glory, null)
  assert.throws(() => parsePlan({ ...special, list: "na" }))
})
const c = process.env.ARMOURY_FILE && validate(JSON.parse(readFileSync(process.env.ARMOURY_FILE)))
if (c?.items?.some((o) => o.id === "wis-a7025ec-seal")) {
  const b = { catalog: c, revision: "v1" }
  const item = (template, name, part = "") =>
    c.items.find(
      (o) =>
        o.units?.split(",").includes(template) && o.name === name && (o.note ?? "").includes(part),
    ).id
  const load = (template, ...names) =>
    compose(
      b,
      { ...settingsFor(c.units.find((u) => u.id === template)), campaign: true },
      names.map((name) => item(template, name)),
      false,
    )
  const plan = (list, ...templates) => ({
    ...createPlan("warband", list),
    name: "Test",
    members: templates.map((template, i) => ({
      template,
      id: "m" + i,
      name: "Twin",
      items: [],
      fielded: i !== 1,
    })),
  })
  test("Court recruitment exceptions count reserves, include mixed units and exempt Lust", () => {
    const rules = (list, ...units) => totals(b, verifyPlan(b, plan(list, ...units))).warnings.join()
    assert.match(rules("pri", "priso"), /Troop Flag/)
    assert.match(rules("gre", "gres9"), /First Goetic Warlock/)
    assert.doesNotMatch(rules("gre", "gres9d", "gres9"), /First Goetic Warlock/)
    assert.match(
      rules("glu", "gluso", "glusx", "gluhk", "gluhk", "gluhk"),
      /Hell Knights and Sin Eaters/,
    )
    assert.doesNotMatch(rules("lus", "lusso", "lusw", "lusw"), /fewer/)
    assert.match(rules("co", "coso", "cow", "cow"), /fewer/)
    assert.match(load("glupr", "Rocket-Propelled Grenade").warnings.join(), /no consumables/)
  })
  test("Alternate prices retain the initial issue, second follower, discounted rifle and Warlock costs", () => {
    for (const [l, d] of [
      ["gre", 100],
      ["hl-avarice", 110],
    ]) {
      const t = totals(b, plan(l, l + "s9d", l + "s9"))
      assert.deepEqual(t.roster, { ducats: d, glory: 4 })
      assert.deepEqual(t.force, { ducats: d, glory: 0 })
    }
    const p = { ...plan("pap", "papc", "papy"), specialistForce: true, ducats: 200, glory: 0 }
    p.members[0].items = [item("papc", "Supreme Pontiff’s Crucifix", "Free")]
    p.members[1].items = [item("papy", "Bolt-Action Rifle", "Recruitment")]
    let r = totals(b, verifyPlan(b, p))
    assert.equal(r.roster.ducats - r.force.ducats, 35)
    assert.equal(r.roster.glory, 0)
    assert.match(r.warnings.join(), /Force exceeds 0 D/)
    p.members[0] = {
      ...p.members[0],
      items: [item("papc", "Supreme Pontiff’s Crucifix", "Replacement")],
    }
    assert.equal(totals(b, p).force.glory, 3)
    const f = compose(
      b,
      settingsFor(c.units.find((u) => u.id === "bgk")),
      ["First", "Second"].map((n) => item("bgk", "Grail Devotee", n)),
      false,
    )
    assert.deepEqual(f.cost, { ducats: 75, glory: 2 })
  })
  test("Saint hands, replacement armour, traits and Sloth weapon", () => {
    const s = load("prihk", "Cloak of the Morningstar")
    assert.equal(s.armour, "−3")
    assert.equal(s.profile.armor.length, 1)
    assert.doesNotMatch(
      load("slods", "Desidian Matchlock", "Polearm", "Trench Club").warnings.join(),
      /hands|Too many/,
    )
    assert.match(
      load("slods", "Desidian Matchlock", "Polearm", "Trench Club", "Trench Knife").warnings.join(),
      /three hands/,
    )
    const y = load("priy", "Restraining Muzzle").profile
    assert.ok(!y.keywords.some((o) => o.Name === "NEGATE FEAR"))
    assert.ok(!y.abilities.some((o) => o.Name === "Prideful"))
    assert.throws(() => load("lusy", "Standard Armour"), /prerequisite/)
    assert.equal(load("lusy", "Restraining Muzzle", "Standard Armour").armour, "−1")
  })
  test("House of Wisdom prerequisites, weapons, shared limits and conflicts", () => {
    assert.throws(() => load("wish", "Wind Amulet"), /prerequisite/)
    const h = load("wish", "Seal of Solomon", "Wind Amulet")
    assert.equal(h.cost.ducats, 60)
    assert.equal(uses(h.profile)[0].name, "Wind Amulet")
    const arms = ["Human Hands", "Additional Arm", "Pistol", "Pistol", "Pistol"]
    assert.doesNotMatch(load("wish", ...arms).warnings.join(), /Too many/)
    assert.match(load("wish", ...arms, "Pistol").warnings.join(), /Too many/)
    assert.match(load("wisa", "Medi-kit", "School of Medicine").warnings.join(), /conflicts/)
    const p = plan("wis", "wisa", "wisz")
    p.members[0].items = [item("wisa", "Automatic Rifle", "New Antioch")]
    p.members[1].items = [item("wisz", "Automatic Shotgun", "New Antioch")]
    assert.match(totals(b, verifyPlan(b, p)).warnings.join(), /Weapon Collections · New Antioch/)
  })
  test("Battle uses pick up keyword gear and once-per-game abilities, excluding repeatable powers", () => {
    assert.deepEqual(
      uses(load("prophet", "Blessed Icon").profile).map((o) => o.name),
      ["Memento Mori", "Blessed Icon"],
    )
    assert.ok(uses(load("lazprophet").profile).some((r) => r.name === "Memento Mori"))
    assert.deepEqual(uses(load("cohu").profile), [])
    assert.deepEqual(
      uses(load("tp-methodiusshrine").profile).map((r) => r.name),
      ["TOUGH"],
    )
  })
}
