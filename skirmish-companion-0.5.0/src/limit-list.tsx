import { useState } from "preact/hooks"
import type { Catalog } from "./armoury.ts"
import type { Limit } from "./limits.ts"
import { Select } from "./loadout.tsx"
import { ask } from "./dialog.ts"

const fields = {
  min: "Minimum",
  max: "Maximum",
  maxAt1000: "Max at 1,000 D",
  multiplier: "Per model",
}

export function LimitList({
  catalog,
  gm,
  list,
  setList,
  query,
  save,
}: {
  catalog: Catalog
  gm: boolean
  list: string
  setList: (v: string) => void
  query: string
  save: (c: Catalog) => void
}) {
  const [error, fail] = useState("")
  const limits = catalog.limits ?? []
  const names = new Map([...catalog.units, ...catalog.items].map((o) => [o.id, o.name]))
  const lists = new Map(catalog.units.map((u) => [u.list, u.variant || u.faction]))
  const name = (id: string) => names.get(id) ?? id
  const rows = limits.filter(
    (r) =>
      (!list || r.list === list) &&
      [r.label, lists.get(r.list), r.list, ...(r.units ?? []).map(name), ...(r.ids ?? []).map(name)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  async function change(r: Limit, key: keyof typeof fields) {
    const raw = await ask(r.label + " · " + fields[key], String(r[key]))
    if (raw === null) return
    try {
      if (!/^\d+$/.test(raw.trim())) throw Error("Enter a non-negative whole number.")
      save({ ...catalog, limits: limits.map((v) => (v === r ? { ...v, [key]: Number(raw) } : v)) })
      fail("")
    } catch (e) {
      fail(String(e))
    }
  }
  return (
    <>
      <Select
        label="List"
        value={list}
        set={setList}
        choices={[["", "All lists"], ...[...lists].map(([id, title]) => [id, title])]}
      />
      <p>
        Additional catalogue limits · {rows.length}. Counts include reserves. Warnings allow saving.
      </p>
      {error && <p role="alert">{error}</p>}
      {rows.map((r) => (
        <article class="limit-entry">
          <small>
            {lists.get(r.list)} · {r.units ? "Per model" : "Roster"}
          </small>
          <strong>{r.label}</strong>
          {r.units && <p>{r.units.map(name).join(", ")}</p>}
          {r.when && <p>With {name(r.when)}</p>}
          {r.unless && <p>Except with {name(r.unless)}</p>}
          {r.per && <p>Per {name(r.per)}</p>}
          {r.measure === "owners" && <p>Count each model once.</p>}
          <div class="toolbar">
            {(Object.keys(fields) as (keyof typeof fields)[])
              .filter((k) => r[k] !== undefined)
              .map((k) => {
                const text = fields[k] + " " + r[k]
                return gm ? (
                  <button
                    aria-label={"Edit " + r.label + " " + fields[k]}
                    onClick={() => change(r, k)}
                  >
                    {text}
                  </button>
                ) : (
                  <span>{text}</span>
                )
              })}
          </div>
          {r.ids && (
            <details>
              <summary>Counted entries · {r.ids.length}</summary>
              {r.ids.map(name).join(", ")}
            </details>
          )}
          {gm && (
            <button
              class="remove-limit"
              onClick={async () => {
                if (await ask("Remove this additional limit from the draft? " + r.label)) {
                  save({ ...catalog, limits: limits.filter((v) => v !== r) })
                  fail("")
                }
              }}
            >
              Remove limit
            </button>
          )}
        </article>
      ))}
    </>
  )
}
