import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { catalog, guard, blade } from "./catalog.mjs"
import { compose, settingsFor, validate } from "../src/armoury.ts"
import { createPlan, totals, verifyPlan } from "../src/roster.ts"

const group = { list: "test", label: "Guard company", ids: ["guard", "otherGuard"], max: 2 }
function book(...limits) {
  return {
    revision: "v1",
    catalog: validate({
      ...catalog,
      units: [
        { ...guard, note: "Roster 2-8" },
        { ...guard, id: "otherGuard", name: "Guest" },
      ],
      limits,
    }),
  }
}
function roster(b, list, models, ducats = null) {
  const members = models.map((model, i) => {
    const [template, ...items] = typeof model === "string" ? [model] : model
    return { template, items, fielded: i === 0, name: "Member " + i, id: "m" + i }
  })
  const plan = verifyPlan(b, { ...createPlan("warband", list), members, ducats, name: "Test" })
  return totals(b, plan)
}
test("List limits reject broken, cross-list, ambiguous or inconsistent catalogue data", () => {
  for (const patch of [
    { ids: [] },
    { ids: ["guard", "guard"] },
    { ids: ["unknown"] },
    { ids: ["other"] },
    { ids: ["guard", "blade"] },
    { units: ["guard"] },
    { when: "other" },
    { min: 3 },
    { max: -1 },
    { max: 1.5 },
    { measure: "invalid" },
    { measure: "owners" },
    { per: "blade" },
    { per: "guard", belowKeyword: "WATCH" },
    { maxAt1000: "3" },
  ])
    assert.throws(() => book({ ...group, ...patch }), /Invalid limit/)
})
test("Shared maxima include reserves, lower bounds handle ranges, and previews are non-blocking", () => {
  const b = book(group)
  assert.match(roster(b, "test", ["otherGuard"]).warnings.join(), /Guard · 0, minimum 2/)
  assert.match(roster(b, "test", ["guard"]).warnings.join(), /Guard · 1, minimum 2/)
  const t = roster(b, "test", ["guard", "guard", "otherGuard"])
  assert.deepEqual(t.warnings, ["Guard company · 3, limit 2."])
  assert.equal(t.roster.ducats, 180)
  assert.equal(t.force.ducats, 60)
  assert.ok(!t.incomplete)
})
test("Threshold replaces note cap, quantities and distinct owners are separate", () => {
  const b = book(
    { ...group, label: "Blades", ids: ["blade"], maxAt1000: 3 },
    { ...group, label: "Owners", ids: ["blade"], measure: "owners", max: 1, when: "otherGuard" },
  )
  b.catalog.items[1].note = "Limit: 2"
  const rows = [
    ["guard", "blade", "blade"],
    ["guard", "blade"],
  ]
  assert.deepEqual(roster(b, "test", rows, 999).warnings, ["Blades · 3, limit 2."])
  assert.deepEqual(roster(b, "test", rows, 1000).warnings, [])
  assert.deepEqual(roster(b, "test", [...rows, "otherGuard"], 1000).warnings, [
    "Owners · 2, limit 1.",
  ])
})
test("Per-model counts include fixed items, use adjusted prices and isolate permanent abilities", () => {
  const b = book(
    { list: "test", label: "Suit", units: ["guard"], measure: "suits", min: 1 },
    { list: "test", label: "Gear", units: ["guard"], measure: "kitDucats", min: 10 },
  )
  b.catalog.items.push({
    ...blade,
    id: "spell",
    name: "Spell",
    category: "Faction Abilities & Spells",
    ducats: 20,
  })
  const settings = { ...settingsFor(guard), prices: { blade: { ducats: 8, glory: 1 } } }
  const x = compose(b, settings, ["blade", "spell"], false)
  assert.deepEqual(
    x.checks.map((r) => r.value),
    [1, 8],
  )
  assert.match(x.warnings.join(), /8 D, minimum 10 D/)
  assert.equal(x.cost.ducats, 88)
})

const data = process.env.ARMOURY_FILE && JSON.parse(readFileSync(process.env.ARMOURY_FILE))
if (data?.limits?.some((r) => r.list === "bg")) {
  const b = { revision: "test", catalog: validate(data) }
  const messages = (list, ...models) => roster(b, list, models).warnings.join(" ")
  const load = (id, ...names) => {
    const unit = data.units.find((u) => u.id === id)
    const items = names.map(
      (name) =>
        data.items.find(
          (o) =>
            o.list === unit.list &&
            o.name === name &&
            (!o.units || o.units.split(",").includes(id)),
        ).id,
    )
    return compose(b, settingsFor(unit), items, false)
  }
  test("Faction selections share limits across variants and respond to other members", () => {
    assert.match(messages("na", "nal", "nai", "nai", "naj", "naj"), /all variants.*4, limit 3/)
    assert.match(messages("red", "redl", "redp", "redp", "redc"), /with Trench Cleric/)
    assert.doesNotMatch(messages("red", "redl", "redp", "redp"), /Sniper/)
    assert.match(messages("bg", "bgt"), /Lord of Tumours or Plague Knight/)
    assert.doesNotMatch(messages("bg", "bgk", "bgk", "bgk"), /Plague Knights with/)
    assert.match(messages("bg", "bglo", "bgk", "bgk", "bgk"), /Plague Knights with/)
    assert.match(
      messages("hl-ghosts", "hl-ghostspriest", "hl-ghostschorister", "hl-ghostsban"),
      /Banshee/,
    )
    assert.match(
      messages("tp-methodius", "tp-methodiusshrine", "tp-methodiusgun", "tp-methodiusgun"),
      /both variants/,
    )
    const named = (list, name) => data.items.find((o) => o.list === list && o.name === name).id
    const veteran = ["hl-raiderstrooper", named("hl-raiders", "Legionnaire · Ranged")]
    assert.match(messages("hl-raiders", veteran), /Raider Legionnaires/)
    assert.doesNotMatch(messages("hl-raiders", veteran, "hl-raiderstrooper"), /Raider Legionnaires/)
    const zealot = ["tp-processionpilgrim", named("tp-procession", "Zealot Strength")]
    assert.doesNotMatch(messages("tp-procession", zealot, zealot, zealot), /Zealot Strength/)
    assert.match(
      messages("tp-procession", zealot, zealot, zealot, zealot),
      /Zealot Strength.*limit 3/,
    )
    const gunner = ["alby", named("alb", "Machine Gun")]
    assert.match(messages("alb", gunner, gunner), /Machine Gun.*limit 1/)
    const thrall = roster(b, "hun", ["hunct"])
    assert.equal(thrall.fielded, 0)
    assert.equal(thrall.force.glory, 2)
    assert.match(messages("wis", "wisa", "wish", "wish"), /per Alchemist/)
    assert.match(
      messages("flo", "floprophet", "flocastigator", ...Array(3).fill("flocommunicant")),
      /two per Castigator/,
    )
    assert.match(messages("co", "copr", "cow"), /DEMONIC/)
    assert.doesNotMatch(messages("co", "copr", "cow", "coy"), /DEMONIC/)
    assert.match(messages("hun", "hunlo", "hunhag"), /Other models.*minimum 1000 D/)
  })
  test("Armor, weapons, upgrades and powers give per-model advice", () => {
    assert.match(load("bgk", "Trench Shield").warnings.join(), /Suit of armour/)
    assert.doesNotMatch(load("bgk", "Standard Armour").warnings.join(), /Suit of armour/)
    assert.match(load("bgk", "Knight Companion of the Fly").warnings.join(), /Fly bonus/)
    assert.match(load("tp-methodiusnun").warnings.join(), /Standard Armour/)
    assert.match(
      load("tp-methodiusgun", "Gas Filters", "Grand Anchorite", "Piston Legs").warnings.join(),
      /Shrine upgrades/,
    )
    assert.match(load("wretched").warnings.join(), /Weapon required/)
    assert.doesNotMatch(load("wretched", "Trench Knife").warnings.join(), /Weapon required/)
    assert.match(load("cohk", "Black Heart", "Raining Blood").warnings.join(), /Goetic Powers/)
    assert.doesNotMatch(
      load("slohk", "Black Heart", "Raining Blood").warnings.join(),
      /Goetic Powers/,
    )
    assert.match(load("wish", "Hawk Eyes", "Hypnotic Eyes").warnings.join(), /Two Heads/)
    assert.doesNotMatch(
      load("wish", "Hawk Eyes", "Hypnotic Eyes", "Two Heads").warnings.join(),
      /Two Heads/,
    )
    assert.match(load("wish", "Massive Size", "Wings").warnings.join(), /conflicts/)
    assert.match(load("grepr", "Black Heart").warnings.join(), /Battlekit · 0 D/)
    assert.doesNotMatch(load("tps7", "Great Sword/Axe").warnings.join(), /Melee hands/)
  })
}
