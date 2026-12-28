import { createPlan, type Plan } from "./roster.ts"
import type { Catalog } from "./armoury.ts"

// Only references into the GM's catalogue. Stats, costs and availability stay there.
type Starter = {
  name: string
  list: string
  models: [string, string, ...string[]][]
  pairs?: [number, number][]
}
export const starters: Starter[] = [
  {
    list: "na",
    name: "The Brass Watch",
    models: [
      ["nal", "Leon", "na-013398c", "na-b761efc", "na-35c42e7", "na-fd20d2f"],
      ["nap", "Felix", "na-4559acb", "na-c8da2e0"],
      ["nac", "Marta", "na-8a4bbcd", "na-93ae457"],
      ["nae", "Orin", "na-941a6c9"],
      ["nai", "Abel", "na-a32709f", "na-fd20d2f"],
      ["nat", "Iris", "na-d9178bd", "na-b761efc"],
      ["nay", "Beck", "na-158b41e", "na-5abd1f8"],
      ["nay", "Lee", "na-158b41e"],
      ["nam", "Vera"],
    ],
    pairs: [
      [6, 7],
      [3, 5],
    ],
  },
  {
    list: "tp",
    name: "The Bell Road",
    models: [
      ["prophet", "Lucan", "tp-pistol", "tp-sword-axe", "tp-reinforced-armour", "tp-iron-capirote"],
      ["castigator", "Tomas", "tp-flail-scourge", "tp-pistol", "tp-standard-armour"],
      ["communicant", "Gideon", "tp-great-hammer-maul"],
      ["nun", "Agnes", "tp-pistol", "tp-sword-axe", "tp-warcross", "tp-mountaineer-kit"],
      ["nun", "Clara", "tp-pistol", "tp-sword-axe", "tp-warcross"],
      ["pilgrim", "Jacob", "tp-bolt-action-rifle", "tp-bayonet", "tp-standard-armour"],
      ["pilgrim", "Peter", "tp-shotgun", "tp-bayonet", "tp-standard-armour"],
      ["pilgrim", "Alda", "tp-bolt-action-rifle", "tp-bayonet", "tp-trench-club"],
      ["prisoner", "Rook", "device", "minen"],
    ],
  },
  {
    list: "hl",
    name: "The Hollow Choir",
    models: [
      ["priest", "Vesper", "hl-pistol", "hl-sword-axe", "hl-reinforced-armour"],
      ["commando", "Shade", "hl-silenced-pistol", "hl-gas-grenades"],
      ["chorister", "Cantor", "hl-shotgun", "hl-trench-club", "hl-standard-armour"],
      ["anointed", "Ash", "hl-machine-gun", "hl-combat-helmet", "hl-trench-club"],
      ["witch", "Cinder"],
      ["trooper", "Flint", "hl-bolt-action-rifle", "hl-bayonet"],
      ["trooper", "Slate", "hl-bolt-action-rifle", "hl-bayonet"],
      ["wretched", "Wisp", "hl-bolt-action-rifle"],
    ],
  },
  {
    list: "is",
    name: "The Saffron Gate",
    models: [
      ["isy", "Cem", "is-013398c", "is-b761efc", "is-35c42e7", "is-fd20d2f"],
      ["isa", "Narin", "is-e92789b", "is-b761efc", "is-35c42e7", "is-acdf183"],
      ["isj", "Orhan", "is-9fcf2a4", "is-fd20d2f"],
      ["isj", "Murat", "is-5165570", "is-8a4bbcd"],
      ["isl", "Ember", "is-94eb67e"],
      ["issapper", "Yusuf", "is-941a6c9", "is-35c42e7"],
      ["isz", "Selim", "is-e92789b", "is-b761efc", "is-35c42e7", "is-1c90dd6"],
      ["isz", "Eren", "is-e92789b", "is-b761efc", "is-35c42e7", "is-1c90dd6"],
      ["isz", "Defne", "is-e92789b", "is-b761efc", "is-35c42e7", "is-1c90dd6"],
    ],
  },
  {
    list: "bg",
    name: "The Bitter Harvest",
    models: [
      ["bglo", "Morbus", "bg-39d5ca7", "bg-35c42e7"],
      ["bgk", "Rust", "bg-25a4349", "bg-93a802f", "bg-35c42e7"],
      ["bgk", "Verdigris", "bg-9ad2d1c", "bg-93a802f", "bg-35c42e7"],
      ["bgg", "Sickle", "bg-013398c", "bg-495db2a"],
      ["bgam", "Mire"],
      ["bgd", "Brine"],
      ["bgt", "Husk", "bg-5dc58b7"],
      ["bgt", "Mold", "bg-5dc58b7"],
    ],
  },
  {
    list: "co",
    name: "The Ember Pact",
    models: [
      ["copr", "Orias", "co-607b7d2", "co-2d73692", "co-d567846", "co-2bc4ae0"],
      ["coso", "Silex", "co-b761efc", "co-35c42e7", "co-8bf7afd", "co-d567846"],
      ["cohk", "Vhal", "co-09f1edc", "co-1abb4cf"],
      ["cohu", "Neris"],
      ["coy", "Thorn", "co-8b19462", "co-93ae457"],
      ["coy", "Briar", "co-f0e5424", "co-b761efc"],
      ["cow", "Wick", "co-93ae457"],
      ["cow", "Coal", "co-93ae457"],
    ],
  },
]

export function availableStarters(catalog: Catalog) {
  const units = new Map(catalog.units.map((u) => [u.id, u.list]))
  const items = new Set(catalog.items.map((o) => o.id))
  return starters.filter((s) =>
    s.models.every(
      ([unit, , ...kit]) => units.get(unit) === s.list && kit.every((id) => items.has(id)),
    ),
  )
}

export function starterPlan(source: Starter): Plan {
  const members = source.models.map(([template, name, ...items]) => ({
    id: crypto.randomUUID(),
    template,
    name,
    items,
    fielded: true,
  }))
  return {
    ...createPlan("warband", source.list),
    name: source.name,
    rosterDucats: 700,
    ducats: 700,
    fieldStrength: 10,
    glory: 0,
    members,
    fireteams: source.pairs?.map(([a, b]) => ({
      first: members[a].id,
      second: members[b].id,
      source: "regular" as const,
    })),
  }
}
