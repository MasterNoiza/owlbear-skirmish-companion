import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { compose, settingsFor, validate } from "../src/armoury.ts"
import { blank, read } from "../src/model.ts"
import {
  castingNote,
  isPower,
  powerLabel,
  rosterPowerLimit,
  separatePowers,
} from "../src/goetic.ts"
import { blade, catalog, guard } from "./catalog.mjs"

const spell = {
  ...blade,
  id: "glow",
  name: "Glow",
  type: "Goetic Spell",
  category: "Faction Abilities & Spells",
  range: "",
  note: "Spell (Cost 1-3) · Limit: 2",
  unique: true,
}
const passive = { ...spell, id: "rest", name: "Rest", type: "Goetic Ability", note: "Ability" }
const book = {
  revision: "v1",
  catalog: validate({ ...catalog, items: [...catalog.items, spell, passive] }),
}

test("Power snapshots retain casting costs, purchase prices and separate ordinary abilities", () => {
  const { profile } = compose(book, settingsFor(guard), ["glow", "rest"], false)
  const unit = read(JSON.parse(JSON.stringify({ ...blank(), profile })))
  const { powers, abilities } = separatePowers(unit.profile)
  assert.deepEqual(
    powers.map((a) => a.Goetic),
    ["Spell · 1–3 Sin", "Ability"],
  )
  assert.deepEqual(
    abilities.map((a) => a.Name),
    ["Scout"],
  )
  assert.equal(powers[0]["Values / costs"], "5 D · 1 G")
  assert.equal(profile.ducats, "70")
  assert.equal(profile.weapons.length, 0)
  assert.throws(
    () => compose(book, settingsFor(guard), ["glow", "glow"], false),
    /Already equipped/,
  )
  powers[0].Goetic = {}
  assert.throws(() => read(unit), /damaged/)
})

test("Legacy catalogue and token rows retain their descriptions, manual abilities stay ordinary", () => {
  const old = {
    ...spell,
    type: "",
    note: "Spell (2/4/6) · Limit: 1",
    description: "Goetic Power · Ref",
  }
  const p = blank().profile
  p.abilities = [{ Name: old.name, Description: old.description }]
  assert.equal(separatePowers(p, [old]).powers.length, 0)
  p.kit = { revision: "1", settings: settingsFor(guard), ids: [old.id] }
  assert.equal(separatePowers(p, [old]).powers[0].Goetic, "Spell · 2/4/6 Sin")
  assert.equal(separatePowers(p).powers[0].Goetic, "Power")
  assert.equal(p.abilities[0].Goetic, undefined)
  assert.equal(
    powerLabel(
      { ...old, name: "Burning Inferno", description: "Innate Goetic Power", note: "" },
      "Court",
    ),
    "Spell · 1–3 Sin",
  )
})
test("Roster usage separates the edited model from other purchases and reserves", () => {
  assert.deepEqual(rosterPowerLimit(spell, ["glow", "vest"], ["glow"]), { used: 2, max: 2 })
  assert.deepEqual(rosterPowerLimit(spell, ["glow", "glow"], ["glow"]), { used: 3, max: 2 })
  assert.equal(rosterPowerLimit(passive, [], []), undefined)
  assert.equal(rosterPowerLimit({ ...blade, note: "Limit: 2" }, [], []), undefined)
})

const c = process.env.ARMOURY_FILE && validate(JSON.parse(readFileSync(process.env.ARMOURY_FILE)))
if (c && c.items.some((o) => o.id === "env-moloch")) {
  const load = (template, ...names) => {
    const u = c.units.find((t) => t.id === template)
    const ids = names.map((n) => c.items.find((o) => o.list === u.list && o.name === n).id)
    return compose(
      { catalog: c, revision: "v1" },
      { ...settingsFor(u), campaign: true },
      ids,
      false,
    )
  }
  const powers = (template, ...names) => separatePowers(load(template, ...names).profile).powers
  test("Court lists expose all purchased powers with costs and legal recipients", () => {
    const base = c.items.filter((o) => isPower(o) && !o.fixedOnly && !o.group)
    assert.equal(new Set(base.map((o) => o.name)).size, 28)
    assert.equal(new Set(base.map((o) => o.list)).size, 8)
    for (const o of base) {
      for (const id of o.units.split(",")) {
        const row = powers(id, o.name).find((a) => a.Name === o.name)
        assert.ok(row)
        assert.match(row.Goetic, /^(Ability|Spell · [0-9–/]+ Sin)$/)
      }
    }
    assert.equal(powers("cohu").length, 3)
    assert.throws(() => load("cohu", "Black Heart"), /Other unit/)
    assert.match(load("cohu", "Bestial Skin Cloak").warnings.join(), /Cannot cast/)
    assert.match(castingNote(load("lusso").profile), /non-DEMONIC/)
  })
  test("Pledges are exclusive, prerequisite-bound and do not consume purchased slots", () => {
    const item = "Craven Vassalage",
      a = "Pledged to Moloch · Burning Inferno",
      b = "Pledged to Leviathan · Beacon of Corruption"
    assert.throws(() => load("envhk", a), /prerequisite/)
    assert.throws(() => load("envhk", item, a, b), /Choose one/)
    assert.match(load("envhk", item).warnings.join(), /pledge/)
    const chosen = load("envhk", item, a, "Black Heart")
    assert.equal(chosen.cost.glory, 5)
    assert.equal(separatePowers(chosen.profile).powers.length, 3)
    assert.doesNotMatch(chosen.warnings.join(), /pledge|Goetic/)
    assert.equal(powers("envhk", item, b).length, 1)
  })
  test("Warlocks, Pit Locusts and Sin Eaters have distinct access, costs and slots", () => {
    assert.deepEqual(
      powers("hls9").map((a) => a.Goetic),
      ["Spell · 0 Blood", "Spell · 2 Blood"],
    )
    assert.deepEqual(
      powers("gres9d").map((a) => a.Goetic),
      ["Spell · 0 Sin", "Spell · 2 Sin"],
    )
    assert.match(load("gres9d", "Body of Gold", "Fool’s Reward").warnings.join(), /Goetic Powers/)
    assert.equal(load("glupl", "Eater of the Flesh").cost.ducats, 100)
    assert.throws(() => load("glupl", "Black Heart"), /Other unit/)
    assert.equal(load("glusx", "Eater of the Flesh").cost.ducats, 150)
    assert.match(
      load("glusx", "Eater of the Flesh", "Black Heart").warnings.join(),
      /Goetic Powers/,
    )
  })
  test("Koraktor grants one exceptional purchase, with regular price and no ordinary slot", () => {
    const k = "The Koraktor",
      bonus = "Koraktor · Dispassionate Gaze"
    assert.throws(() => load("coso", bonus), /prerequisite/)
    assert.throws(() => load("coso", k, bonus, "Koraktor · Undo Creation"), /Choose one/)
    const r = load("coso", k, bonus, "Black Heart", "Slavemaster", "Raining Blood")
    assert.equal(r.cost.ducats, load("coso").cost.ducats + 40)
    assert.equal(r.cost.glory, 8)
    assert.equal(separatePowers(r.profile).powers.length, 5)
    assert.doesNotMatch(r.warnings.join(), /Goetic Powers/)
    for (const t of c.items.filter((o) => o.name === k)) {
      const choices = c.items.filter((o) => o.requires === t.id)
      assert.equal(choices.length, 28)
      for (const o of choices) assert.equal(powers(t.units, k, o.name).length, 2)
    }
  })
}
