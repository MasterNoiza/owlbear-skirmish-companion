import { ns } from "./model.ts"
import type { Image, Item } from "@owlbear-rodeo/sdk"

export const terrainKey = ns + "/terrain"
export const libraryKey = ns + "/terrain-library"
export const overlayKey = ns + "/terrain-display"
export const categories = [
  "Trenches",
  "Linear Terrain",
  "Ruined Buildings",
  "Raised Ground",
  "Landmarks",
  "Rivers and Streams",
  "Scatter Terrain",
  "Smoke",
  "Dangerous Terrain",
  "Difficult Terrain",
  "Impassable Terrain",
  "Fortifications",
]
export const traits = [
  "Open",
  "Difficult",
  "Dangerous",
  "Impassable",
  "Cover",
  "Climbable",
  "Walkable",
  "Blocks line of sight",
]
export const parts = ["Standalone", "Segment", "Junction", "Exit", "End cap"] as const
export const statuses = ["Stored", "Available", "Fixed"] as const
export type Measure<T = number> = {
  letter: string
  name: string
  value: T
  min?: T
  max?: T
  editable: boolean
}
export type TerrainProfile<T = number> = {
  id: string
  name: string
  category: string
  length: T
  width: T
  traits: string[]
  notes: string
  system: string
  part: (typeof parts)[number]
  points: Measure<T>[]
}
export type TerrainBook = { version: 1; profiles: TerrainProfile[] }
export type Piece<T = number> = {
  version: 1
  profile: TerrainProfile
  status: (typeof statuses)[number]
  values: Record<string, T>
  source: string
}
export const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
export function newProfile(): TerrainProfile {
  return {
    id: crypto.randomUUID(),
    name: "",
    category: "Trenches",
    length: 6,
    width: 2,
    traits: ["Cover"],
    notes: "",
    system: "",
    part: "Standalone",
    points: [{ letter: "A", name: "Elevation", value: -1, editable: true }],
  }
}
function requireValue(test: unknown, msg: string): asserts test {
  if (!test) throw Error(msg)
}
export function quarter(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n * 4) && Math.abs(n) <= 10000
}
// Keep partial input (including a lone minus or separator) in the movable window draft.
// Only validated numeric measurements may reach Owlbear metadata.
export type InchInput = number | string
export function parseInches(value: InchInput): number {
  if (typeof value === "number") return value
  const text = value.trim()
  if (!/^[+-]?(?:\d+|\d*[.,]\d{1,2}0*)$/.test(text)) return NaN
  return Number(text.replace(",", "."))
}
export function finishProfile(p: TerrainProfile<InchInput>): TerrainProfile {
  const limit = (v?: InchInput) => (v === undefined || v === "" ? undefined : parseInches(v))
  return validateProfile({
    ...p,
    length: parseInches(p.length),
    width: parseInches(p.width),
    points: p.points.map((m) => ({
      ...m,
      value: parseInches(m.value),
      min: limit(m.min),
      max: limit(m.max),
    })),
  })
}
export function finishPiece(p: Piece<InchInput>): Piece {
  const values = Object.fromEntries(Object.entries(p.values).map(([k, v]) => [k, parseInches(v)]))
  return validatePiece({ ...p, values })
}
export function fits(m: Measure, v: number) {
  return quarter(v) && v >= (m.min ?? -Infinity) && v <= (m.max ?? Infinity)
}
function word(s: unknown, max = 80) {
  return typeof s === "string" && s.trim().length > 0 && s.length <= max
}
export function validateProfile(p: TerrainProfile) {
  requireValue(
    p && word(p.id) && /^[\w-]+$/.test(p.id) && word(p.name) && word(p.category),
    "Enter a profile name and category (up to 80 characters).",
  )
  requireValue(
    quarter(p.length) && quarter(p.width) && p.length > 0 && p.width > 0,
    "Use positive dimensions in 0.25″ steps.",
  )
  requireValue(
    Array.isArray(p.traits) &&
      p.traits.every((t) => traits.includes(t)) &&
      new Set(p.traits).size === p.traits.length,
    "Unknown or repeated terrain property.",
  )
  requireValue(
    typeof p.notes === "string" &&
      p.notes.length <= 800 &&
      typeof p.system === "string" &&
      p.system.length <= 80 &&
      parts.includes(p.part),
    "Invalid terrain notes or modular system.",
  )
  requireValue(Array.isArray(p.points) && p.points.length <= 26, "Use at most 26 measurements.")
  const seen = new Set<string>()
  for (const m of p.points) {
    requireValue(
      m && typeof m.letter === "string" && /^[A-Z]$/.test(m.letter) && !seen.has(m.letter),
      "Each PNG letter A–Z may occur only once.",
    )
    seen.add(m.letter)
    requireValue(
      word(m.name) && typeof m.editable === "boolean",
      "Enter a label for " + m.letter + ".",
    )
    requireValue(
      (m.min === undefined || quarter(m.min)) &&
        (m.max === undefined || quarter(m.max)) &&
        fits(m, m.value),
      "Check " + m.letter + ". Use 0.25″ steps and keep the default within its limits.",
    )
  }
  return p
}
export function validateBook(value: unknown): TerrainBook {
  const b = value as TerrainBook
  requireValue(
    b?.version === 1 && Array.isArray(b.profiles),
    "Choose a terrain library JSON (version 1).",
  )
  requireValue(
    new TextEncoder().encode(JSON.stringify(b)).length <= 128000,
    "Terrain library exceeds 128 KB.",
  )
  const ids = b.profiles.map((p) => validateProfile(p).id)
  requireValue(new Set(ids).size === ids.length, "Duplicate terrain profile ID.")
  return b
}
export function readBook(data: Record<string, unknown>) {
  return validateBook(data[libraryKey] ?? { version: 1, profiles: [] })
}
export function isProp(i: Item): i is Image {
  return i.type === "IMAGE" && i.layer === "PROP"
}
export function bind(profile: TerrainProfile, source: string): Piece {
  return {
    version: 1,
    profile: structuredClone(profile),
    values: Object.fromEntries(profile.points.map((m) => [m.letter, m.value])),
    source,
    status: "Stored",
  }
}
export function validatePiece(value: unknown): Piece {
  const piece = value as Piece
  requireValue(
    piece?.version === 1 &&
      statuses.includes(piece.status) &&
      word(piece.source, 256) &&
      piece.values &&
      typeof piece.values === "object" &&
      !Array.isArray(piece.values),
    "Invalid terrain assignment.",
  )
  const p = validateProfile(piece.profile)
  requireValue(
    p.points.every((m) => fits(m, piece.values[m.letter])) &&
      Object.keys(piece.values).length === p.points.length,
    "Check measurements. Use 0.25″ steps within the profile limits.",
  )
  requireValue(
    new TextEncoder().encode(JSON.stringify(piece)).length < 15000,
    "Terrain profile is too large for a prop.",
  )
  return piece
}
export function readPiece(i: Item): Piece | undefined {
  if (!isProp(i) || i.metadata[terrainKey] === undefined) return
  const p = validatePiece(i.metadata[terrainKey])
  // Native copies retain measurements but must be released separately.
  return p.source === i.id ? p : { ...p, source: i.id, status: "Stored" }
}
export function measurementText(p: Piece) {
  return p.profile.points.map((m) => m.letter + " " + p.values[m.letter] + "″")
}
export function propScale(i: Image, p: TerrainProfile) {
  requireValue(
    [i.grid.dpi, i.image.width, i.image.height].every((n) => Number.isFinite(n) && n > 0),
    "Check the PNG and grid dimensions.",
  )
  return {
    x: ((Math.sign(i.scale.x) || 1) * p.length * i.grid.dpi) / i.image.width,
    y: ((Math.sign(i.scale.y) || 1) * p.width * i.grid.dpi) / i.image.height,
  }
}
export function miniInches(s: string) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*mm\s*$/i.exec(s)
  return m ? (Number(m[1].replace(",", ".")) / 25.4).toFixed(2) + "″" : ""
}
export function displayMode() {
  try {
    return localStorage.getItem(overlayKey) ?? "Off"
  } catch {
    return "Off"
  }
}
