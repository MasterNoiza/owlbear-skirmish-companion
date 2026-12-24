import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import { parseCatalog, compose, settingsFor, reason } from "../src/armoury.ts"
import { read, blank } from "../src/model.ts"
import { createPlan, verifyPlan, totals, copyPlan } from "../src/roster.ts"
const c = parseCatalog(readFileSync(process.env.ARMOURY_FILE, "utf8"))
const book = { revision: "audit", catalog: c }
const offers = new Map(c.items.map((o) => [o.id, o]))
const split = (s) =>
  s
    ?.split(",")
    .map((x) => x.trim())
    .filter(Boolean) ?? []
const used = new Set()
let count = 0,
  denied = 0
const empty = new Set()
const failure = []
for (const o of c.items) {
  if (!o.description) empty.add(o.name)
  for (const k of split(o.keywords)) if (!c.glossary[k]) empty.add(k)
}
for (const list of new Set(c.units.map((u) => u.list))) {
  const units = c.units.filter((u) => u.list === list)
  const members = units.map((u) => ({
    id: u.id,
    name: u.name,
    template: u.id,
    fielded: true,
    items: [],
  }))
  const p = verifyPlan(book, { ...createPlan("warband", list), name: list, members })
  const clone = verifyPlan(book, JSON.parse(JSON.stringify(copyPlan(p))))
  assert.deepEqual(totals(book, p).force, totals(book, clone).force)
  for (const u of units) {
    const fixed = split(u.fixed)
    fixed.forEach((id) => used.add(id))
    function verify(ids) {
      const r = compose(book, { ...settingsFor(u), campaign: true }, ids, false)
      for (const k of ["ducats", "glory"])
        assert.equal(r.cost[k], u[k] + ids.reduce((sum, id) => sum + offers.get(id)[k], 0))
      read({ ...blank(), profile: r.profile })
      for (const a of [...r.profile.abilities, ...r.profile.keywords, ...r.profile.guide])
        if (!a.Description) empty.add(a.Name)
      ids.forEach((id) => used.add(id))
      count++
    }
    verify([])
    for (const o of c.items) {
      if (o.list !== list || o.fixedOnly || o.unpriced || fixed.includes(o.id)) continue
      if (reason(o, u, [], true) === "Other unit types only") {
        denied++
        continue
      }
      function options(id, path = []) {
        if (fixed.includes(id)) return [[]]
        if (path.includes(id)) return []
        const item = offers.get(id)
        const one = split(item.anyOf)
        return (one.length ? one : [""]).flatMap((alt) =>
          [...split(item.requires), alt]
            .filter(Boolean)
            .reduce(
              (sets, pre) =>
                sets.flatMap((s) => options(pre, [...path, id]).map((arr) => [...s, ...arr])),
              [[id]],
            ),
        )
      }
      let err = "cycle"
      for (const ids of options(o.id)) {
        try {
          verify([...new Set(ids.reverse())])
          err = ""
          break
        } catch (e) {
          err = e.message
        }
      }
      if (err) failure.push([u.id, o.id, err])
    }
  }
}
const blocked = failure.filter(([, , msg]) => msg.endsWith("Other unit types only"))
const errors = failure.filter((row) => !blocked.includes(row))
const unused = c.items.filter((o) => !used.has(o.id))
console.log(
  JSON.stringify({
    units: c.units.length,
    offers: c.items.length,
    count,
    denied,
    unused: unused.map((o) => o.id),
    empty: [...empty],
    restrictedPrerequisites: blocked.length,
    errors,
  }),
)
assert.deepEqual(errors, [])
assert.ok(unused.every((o) => o.unpriced))
assert.equal(empty.size, 0)
