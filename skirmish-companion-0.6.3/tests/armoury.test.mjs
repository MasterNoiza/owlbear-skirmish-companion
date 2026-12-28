import { battlekit } from "../src/battlekit.ts"
import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { catalog, guard, blade } from "./catalog.mjs"
import {
  applyOperation,
  parseCatalog,
  catalogByteLimit,
  compose,
  reason,
  settingsFor,
  validate,
  split,
  categories,
} from "../src/armoury.ts"
import { blank, read } from "../src/model.ts"

const book = { revision: "v1", catalog: validate(catalog) }
const settings = settingsFor(guard)
const assign = (unit) =>
  applyOperation(
    unit,
    { select: ["blade"], settings, revision: "v1", previous: unit?.profile },
    true,
    book,
  )
test("Import rejects duplicate IDs, broken references, invalid prices and ambiguous lists", () => {
  for (const patch of [
    { version: 2 },
    { items: [...catalog.items, blade] },
    { units: [{ ...guard, fixed: "missing" }] },
    { units: [guard, { ...guard, id: "second", variant: "Annex" }] },
    ...[
      { requires: "blade" },
      { category: "unspecified" },
      { ducats: -5 },
      { units: "unknown" },
      { glory: 1.75 },
      { campaign: "yes" },
    ].map((prop) => ({ items: [catalog.items[0], { ...blade, ...prop }] })),
  ])
    assert.throws(() => validate({ ...catalog, ...patch }))
})
test("Included items, repeat purchases, unit price replacement and signed corrections", () => {
  const gm = {
    ...settings,
    prices: { blade: { ducats: 3, glory: 2 } },
    adjustments: { ducats: -4, glory: 1 },
    stats: { modelHeight: "33 mm" },
  }
  const { profile, cost } = compose(book, gm, ["blade", "blade"], false)
  assert.deepEqual(cost, { ducats: 62, glory: 5 })
  assert.equal(profile.armor[0]["Values / costs"], "Included")
  assert.equal(profile.modelHeight, "33 mm")
  assert.equal(profile.guide[0].Description, "Sharp")
  assert.equal(profile.abilities[0].Description, "Move early")
  assert.throws(() => compose(book, gm, ["vest"], true), /fixed equipment/)
})
test("Eligibility and prerequisites respect list, unit, campaign access and equipped items", () => {
  const [, , hilt, other, medal] = catalog.items
  assert.match(reason(other, guard, []), /list/)
  assert.match(reason({ ...blade, units: "other" }, guard, []), /unit/)
  assert.match(reason(medal, guard, []), /Campaign/)
  assert.equal(reason(medal, guard, [], true), "")
  assert.equal(reason({ ...blade, anyOf: "vest,sword" }, guard, []), "")
  assert.match(reason(hilt, guard, []), /prerequisite/)
  assert.throws(() => compose(book, settings, ["hilt"], false), /prerequisite/)
  assert.throws(() => compose(book, settings, ["blade", "hilt", "hilt"], false), /Already/)
  assert.ok(compose(book, settings, ["other"], true).warnings.length)
  const conflict = {
    ...catalog,
    items: [...catalog.items, { ...blade, id: "knife", conflicts: "blade" }],
  }
  assert.match(
    compose({ ...book, catalog: conflict }, settings, ["knife", "blade"], false).warnings.join(),
    /conflicts/,
  )
})
test("Player may select valid IDs only. GM data survives save and external marker changes", () => {
  const unit = assign()
  const op = { select: ["blade", "hilt"], previous: unit.profile, revision: "v1" }
  for (const forbidden of [
    { ...op, settings: { ...settings, model: "forged" } },
    { ...op, select: ["vest"] },
    { ...op, select: ["other"] },
    { profile: blank("new").profile, previous: unit.profile },
    { toggle: "armour" },
    { counter: "ducats", by: 1 },
  ])
    assert.throws(() => applyOperation(unit, forbidden, false, book))
  const updated = applyOperation(unit, { counter: "blood", by: 1 }, false)
  const next = applyOperation(updated, op, false, book)
  assert.equal(next.state.blood, 1)
  assert.equal(next.profile.ducats, "70")
  assert.deepEqual(next.profile.kit.settings, settings)
  assert.equal(next.profile.armor.length, 1)
  assert.deepEqual(read(JSON.parse(JSON.stringify(next))), next)
  assert.throws(() => applyOperation(next, op, false, book), /changed elsewhere/)
})
test("Stored snapshots survive publication. Stale choices and unreviewed updates are rejected", () => {
  const unit = assign()
  const next = { revision: "v2", catalog: { ...catalog, units: [{ ...guard, ducats: 100 }] } }
  const op = { select: ["blade"], previous: unit.profile, revision: "v1" }
  assert.throws(() => applyOperation(unit, op, false, next), /Armoury changed/)
  assert.throws(() => applyOperation(unit, { ...op, revision: "v2" }, false, next), /GM/)
  assert.equal(read(unit).profile.ducats, "65")
  assert.equal(
    applyOperation(unit, { ...op, revision: "v2", settings }, true, next).profile.ducats,
    "105",
  )
})
test("A legacy profile keeps manual costs until the GM assigns a template", () => {
  const legacy = blank("Original")
  legacy.profile.ducats = "42"
  legacy.state.elevation = -1.5
  const next = applyOperation(legacy, { toggle: "activated" }, false)
  assert.equal(next.profile.ducats, "42")
  assert.throws(() =>
    applyOperation(next, { revision: "v1", previous: next.profile, select: [] }, false, book),
  )
  const converted = assign(next)
  assert.deepEqual(converted.state, next.state)
  assert.equal(converted.profile.ducats, "65")
})
test("Armour separates base, paid gear, fixed gear, equipment, and dice", () => {
  const c = {
    ...catalog,
    items: [
      { ...catalog.items[0], injury: "−2", type: "Armour", inProfile: true },
      blade,
      { ...blade, id: "shield", category: "Armor", type: "Shield", injury: "−1", range: "" },
      { ...blade, id: "buff", category: "Equipment", armourModifier: "-1", range: "" },
      { ...blade, id: "dice", category: "Equipment", armourModifier: "−1 die", range: "" },
    ],
  }
  const gm = { ...settings, stats: { armour: "-2" } }
  const result = compose({ revision: "test", catalog: c }, gm, ["shield", "buff", "dice"], false)
  assert.equal(result.profile.armour, "-2")
  assert.equal(result.armour, "−4")
  assert.match(result.warnings.join(), /final Injury modifier/)
  assert.equal(
    battlekit(read(JSON.parse(JSON.stringify({ ...blank(), profile: result.profile }))).profile).armour,
    "−4",
  )
  c.items[0].inProfile = false
  assert.equal(compose({ revision: "test", catalog: c }, settings, [], false).armour, "−2")
  assert.equal(
    compose({ revision: "test", catalog: c }, { ...settings, stats: { armour: "special" } }, [], false)
      .armour,
    "special",
  )
})
test("Manual profiles preserve totals and can opt into calculated armour", () => {
  const p = blank().profile
  p.armour = "-1"
  p.armor = [{ Name: "coat", "Injury modifier": "−2" }]
  assert.equal(battlekit(p).armour, "-1")
  assert.equal(battlekit({ ...p, sumArmour: true }).armour, "−3")
})
test("Count ranged and melee independently, including duplicates and dual-purpose weapons", () => {
  const pistol = {
    ...blade,
    id: "pistol",
    category: "Ranged Weapons",
    range: "12″ / Melee",
    keywords: "PISTOL",
  }
  const book = {
    revision: "test",
    catalog: {
      ...catalog,
      items: [...catalog.items, pistol, { ...pistol, id: "rifle", type: "2-Handed" }],
    },
  }
  const check = (...ids) => compose(book, settings, ids, false).warnings.join()
  assert.equal(check("blade", "blade", "pistol", "pistol"), "")
  assert.match(check("blade", "blade", "blade"), /Too many melee/)
  assert.match(check("pistol", "pistol", "pistol"), /Too many ranged/)
  assert.match(check("rifle", "pistol"), /Too many ranged/)
  assert.equal(check("rifle", "blade", "blade"), "")
})
test("Shield Combo requires both components. Free-slot weapons still check shield restrictions", () => {
  const shield = { Name: "Shield", Kind: "Shield", Combo: "no" }
  const p = {
    ...blank().profile,
    sumArmour: true,
    armor: [shield],
    weapons: [{ Name: "Pole", Range: "Melee", Type: "2-Handed", Combo: "yes" }],
  }
  assert.match(battlekit(p).warnings.join(), /Shield Combo/)
  shield.Combo = "yes"
  assert.deepEqual(battlekit(p).warnings, [])
  p.weapons.push({
    Name: "Fixed blade",
    Range: "Melee",
    Type: "2-Handed",
    FreeSlot: "yes",
    Combo: "yes",
  })
  assert.deepEqual(battlekit(p).warnings, [])
  p.weapons[1].Combo = "no"
  assert.match(battlekit(p).warnings.join(), /Fixed blade/)
})
test("Unpriced references require explicit GM pricing even with Show all", () => {
  const ref = { ...blade, unpriced: true, list: "core", id: "ref" }
  const lib = { ...book, catalog: { ...catalog, items: [...catalog.items, ref] } }
  assert.throws(() => compose(lib, settings, ["ref"], true), /unit price/)
  const agreed = { ...settings, prices: { ref: { ducats: 20, glory: 0 } } }
  assert.throws(() => compose(lib, agreed, ["ref"], false), /No listed price/)
  assert.equal(compose(lib, agreed, ["ref"], true).cost.ducats, 80)
})

test("Large catalogues import within the UTF-8 byte budget", () => {
  const json = JSON.stringify(catalog)
  assert.deepEqual(parseCatalog(json + " ".repeat(catalogByteLimit - Buffer.byteLength(json))), catalog)
  assert.throws(() => parseCatalog("€".repeat(Math.ceil(catalogByteLimit / 3))), /2 MB/)
})

if (process.env.ARMOURY_FILE) {
  const c = parseCatalog(readFileSync(process.env.ARMOURY_FILE, "utf8"))
  const unit = (id) => c.units.find((u) => u.id === id)
  const available = (id, cat, chosen = []) =>
    c.items
      .filter((o) => o.category === cat && !reason(o, unit(id), chosen))
      .map((o) => o.id)
      .sort()
  const make = (id, ...ids) =>
    compose({ revision: "test", catalog: c }, settingsFor(unit(id)), ids, false)
  test("Private catalogue options are reachable and snapshots round-trip", () => {
    const lists = new Set(c.units.map((u) => u.list))
    assert.ok(lists.has("tp") && lists.has("hl"))
    if (lists.size === 2) assert.equal(c.units.length, 16)
    assert.deepEqual(new Set(c.items.map((o) => o.category)), new Set(categories))
    for (const u of c.units) read({ ...blank(), profile: make(u.id).profile })
    for (const o of c.items) {
      if (!lists.has(o.list)) {
        assert.throws(() => make("pilgrim", o.id))
        continue
      }
      if (o.fixedOnly) {
        assert.ok(c.units.some((u) => split(u.fixed).includes(o.id)), o.id)
        continue
      }
      const alternatives = split(o.anyOf)
      if (!alternatives.length) alternatives.push("")
      const reachable = c.units.some((u) => u.list === o.list && alternatives.some((alt) => {
        const required = new Set([...split(o.requires), alt].filter(Boolean))
        for (const id of required) {
          const item = c.items.find((i) => i.id === id)
          for (const dep of split(item.requires)) required.add(dep)
        }
        const ids = [...required].filter((i) => !split(u.fixed).includes(i))
        if (reason(o, u, ids, true)) return false
        if (ids.some((id) => reason(c.items.find((i) => i.id === id), u, ids, true))) return false
        const { profile } = compose(
          { revision: "test", catalog: c },
          { ...settingsFor(u), campaign: true },
          [...ids, o.id],
          false,
        )
        read(JSON.parse(JSON.stringify({ ...blank(), profile })))
        return true
      }))
      assert.ok(reachable, o.id)
    }
  })
  test("Faction equipment, exceptions and carrying rules", () => {
    const issues = (...args) => make(...args).warnings.join(" ")
    assert.equal(make("nun", "tp-standard-armour", "tp-trench-shield").armour, "−2")
    assert.equal(make("anointed", "hl-trench-shield").armour, "−3")
    assert.equal(issues("anointed", "hl-trench-shield"), "")
    assert.equal(
      issues("pilgrim", "tp-bolt-action-rifle", "tp-bayonet", "tp-sword-axe", "tp-trench-club"),
      "",
    )
    assert.equal(issues("pilgrim", "tp-shotgun", "tp-trench-shield", "tp-bayonet"), "")
    assert.match(issues("pilgrim", "tp-bolt-action-rifle", "tp-trench-shield"), /Shield Combo/)
    assert.match(issues("pilgrim", "tp-pistol", "tp-pistol", "tp-trench-shield"), /Too many ranged/)
    assert.match(issues("trooper", "hl-frag-grenades", "hl-gas-grenades"), /grenade type/)
    assert.match(issues("pilgrim", "tp-great-sword-axe", "tp-sword-axe"), /Too many melee/)
    assert.equal(issues("pilgrim", "strong", "tp-great-sword-axe", "tp-sword-axe"), "")
    assert.equal(issues("communicant", "tp-great-hammer-maul", "tp-trench-shield"), "")
    assert.match(issues("communicant", "tp-great-flail-scourge", "tp-trench-shield"), /Shield Combo/)
    assert.match(issues("pilgrim", "tp-machine-gun", "tp-great-hammer-maul"), /Heavy/)
    assert.match(issues("trooper", "hl-musical-instrument", "hl-shotgun"), /Held gear/)
    assert.equal(issues("trooper", "hl-musical-instrument", "hl-pistol", "hl-gas-grenades"), "")
    assert.equal(issues("shrine"), "")
    assert.equal(issues("wolf"), "")
    const extra = compose(
      { revision: "test", catalog: c },
      { ...settingsFor(unit("priest")), campaign: true },
      ["hl-armour-of-cobar", "hl-trench-shield"],
      false,
    )
    assert.equal(extra.armour, "−4")
    assert.match(extra.warnings.join(), /cannot be worn/)
    assert.match(extra.warnings.join(), /exceeds 3/)
  })

  test("Acceptance examples for costs, fixed items, loadout filters and upgrade effects", () => {
    assert.deepEqual(available("nun", "Ranged Weapons"), ["tp-automatic-pistol", "tp-pistol"])
    assert.deepEqual(available("nun", "Grenades"), ["tp-warcross"])
    assert.equal(make("nun", "tp-pistol", "tp-warcross").cost.ducats, 71)
    assert.deepEqual(available("prisoner", "Unit Upgrades"), [])
    assert.deepEqual(available("prisoner", "Unit Upgrades", ["device"]), ["minen"])
    assert.equal(make("prisoner", "device", "minen").cost.ducats, 55)
    assert.throws(() => make("prisoner", "minen"), /prerequisite/)
    assert.deepEqual(make("commando", "hl-tormentor-chain", "hl-gas-grenades").cost, {
      ducats: 100,
      glory: 3,
    })
    assert.equal(make("anointed").cost.ducats, 95)
    assert.deepEqual(
      make("anointed").fixed.map((o) => o.name),
      ["Reinforced Armour", "Infernal Brand"],
    )
    assert.ok(make("anointed").fixed.every((o) => o.keywords.includes("INNATE")))
    assert.ok(!available("anointed", "Armor").some((id) => id.includes("armour")))
    assert.deepEqual(make("communicant", "tp-machine-gun").cost, { ducats: 100, glory: 2 })
    assert.deepEqual(make("trooper", "hl-machine-gun").cost, { ducats: 70, glory: 0 })
    assert.throws(() => make("trooper", "legion-melee", "legion-ranged"), /Choose one/)
    for (const stat of ["melee", "ranged"]) {
      const { profile, cost } = make("trooper", "legion-" + stat)
      assert.equal(profile[stat], "+1 DICE")
      assert.equal(cost.ducats, 40)
    }
  })
}
