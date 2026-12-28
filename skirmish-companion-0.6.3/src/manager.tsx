import { LimitList } from "./limit-list.tsx"
import { useWindowState, WindowTitle } from "./move.tsx"
import { ask } from "./dialog.ts"
import { useState, useEffect } from "preact/hooks"
import { Download, Upload, Plus, Trash2, Pencil, BookOpen } from "lucide-preact"
import OBR from "@owlbear-rodeo/sdk"
import {
  categories,
  listNames,
  catalogByteLimit,
  parseCatalog,
  effects,
  price,
  split,
  validate,
  zero,
  type Catalog,
  type Template,
  type Offer,
} from "./armoury.ts"
import { publish, useBook } from "./catalog.ts"
import { modifierFields, modifierLabels } from "./modifiers.ts"
import { fields, stats } from "./model.ts"
import { matchesCategory, matches, OfferInfo, Select, SearchBox } from "./loadout.tsx"

type Row = Template | Offer
const isItem = (r: Row): r is Offer => "category" in r
function compare(before: Catalog, after: Catalog) {
  const records = (c: Catalog) =>
    new Map([
      ...[...c.units, ...c.items].map(
        (r) => [r.id, { name: r.name, value: JSON.stringify(r, Object.keys(r).sort()) }] as const,
      ),
      ...(c.limits ?? []).map(
        (r) =>
          [
            "limit/" + JSON.stringify([r.list, r.label, r.units, r.ids]),
            { name: r.label, value: JSON.stringify(r) },
          ] as const,
      ),
      ...Object.entries(c.glossary).map(
        ([name, value]) => ["keyword/" + name, { name, value }] as const,
      ),
    ])
  const a = records(before),
    b = records(after)
  const removed = [...a].filter(([id]) => !b.has(id)).map(([, row]) => row.name)
  const changed = [...b]
    .filter(([id, row]) => a.has(id) && a.get(id)?.value !== row.value)
    .map(([, row]) => row.name)
  const describe = (verb: string, names: string[]) =>
    names.length
      ? verb +
        " " +
        names.length +
        " · " +
        names.slice(0, 4).join(", ") +
        (names.length > 4 ? "…" : "")
      : ""
  return [
    "Added " + (b.size - a.size + removed.length),
    describe("Changed", changed),
    describe("Removed", removed),
  ]
    .filter(Boolean)
    .join("\n")
}
function EntryEditor({
  row,
  catalog,
  save,
  cancel,
}: {
  row: Row
  catalog: Catalog
  save: (r: Row) => void
  cancel: () => void
}) {
  const labels = listNames(catalog, true)
  const [entry, set] = useWindowState("manager-entry", row)
  const [error, fail] = useState("")
  const patch = (key: string, value: string | boolean | number) => {
    set({ ...entry, [key]: value })
    fail("")
  }
  function field(key: string, label: string, multi = false) {
    const value = String(entry[key as keyof Row] ?? "")
    return (
      <label>
        {label}
        {multi ? (
          <textarea value={value} onInput={(e) => patch(key, e.currentTarget.value)} />
        ) : (
          <input value={value} onInput={(e) => patch(key, e.currentTarget.value)} />
        )}
      </label>
    )
  }
  function refs(key: string, label: string, rows: Row[]) {
    const ids = split(String(entry[key as keyof Row] ?? ""))
    return (
      <details class="tune">
        <summary>
          {label} ({ids.length})
        </summary>
        <div class="refs">
          {rows
            .filter((r) => r.id !== row.id)
            .map((r) => (
              <label class="all">
                <input
                  type="checkbox"
                  checked={ids.includes(r.id)}
                  onChange={(e) =>
                    patch(
                      key,
                      (e.currentTarget.checked
                        ? [...ids, r.id]
                        : ids.filter((s) => s !== r.id)
                      ).join(","),
                    )
                  }
                />
                {r.name} · {labels.get(r.list) ?? r.list}
              </label>
            ))}
        </div>
      </details>
    )
  }
  return (
    <div class="editor">
      <div class="form-actions">
        <button onClick={cancel}>Cancel</button>
        <button
          class="primary"
          onClick={() => {
            try {
              save(entry)
            } catch (e) {
              fail(String(e))
            }
          }}
        >
          Keep changes
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <small>
        {isItem(entry) ? "Item" : "Unit"} · {entry.id}
      </small>
      <div class="inputs filters">
        {field("name", "Name")}
        {field("list", "List ID")}
        {(["ducats", "glory"] as const).map((k) => (
          <label>
            {k === "ducats" ? "Ducats" : "Glory"}
            <input
              type="number"
              min="0"
              step="1"
              value={entry[k]}
              onInput={(e) => patch(k, e.currentTarget.valueAsNumber)}
            />
          </label>
        ))}
        {isItem(entry) ? (
          <>
            <Select
              label="Category"
              value={entry.category}
              set={(v) => patch("category", v)}
              choices={categories.map((k) => [k, k])}
            />
            {field("type", "Type / hands")}
            {field("range", "Range")}
            {field("dice", "Dice")}
            {field("injury", "Injury")}
            {entry.category === "Equipment" && field("armourModifier", "Armour modifier (e.g. −1)")}
            {(
              ["inProfile", "freeSlot", "noShield", "unpriced", "once", "replacesArmour"] as const
            ).map((key, i) => (
              <label class="all">
                <input
                  type="checkbox"
                  checked={!!entry[key]}
                  onChange={(e) => patch(key, e.currentTarget.checked)}
                />
                {
                  [
                    "Armour already in profile",
                    "Ignore weapon count",
                    "Cannot use a shield",
                    "No listed price",
                    "Once per battle",
                    "Replaces innate armour (Armour only)",
                  ][i]
                }
              </label>
            ))}
            {field("note", "Limit / note")}
            {field("description", "Short explanation", true)}
            {field("group", "Exclusive group")}
            <details class="tune profile-fields">
              <summary>Model modifiers ({modifierFields.filter((k) => entry[k]).length})</summary>
              <p>
                Permanent model changes only. Use commas between keywords. Bonuses can be negative.
              </p>
              <div class="inputs">{modifierFields.map((k) => field(k, modifierLabels[k]))}</div>
            </details>
            <Select
              label="Upgrade effect"
              value={entry.effect ?? ""}
              choices={effects.map((k) => [k, k || "None"])}
              set={(v) => patch("effect", v)}
            />
            <label class="all">
              <input
                type="checkbox"
                checked={!!entry.unique}
                onChange={(e) => patch("unique", e.currentTarget.checked)}
              />
              Once per model
            </label>
            <label class="all">
              <input
                type="checkbox"
                checked={!!entry.fixedOnly}
                onChange={(e) => patch("fixedOnly", e.currentTarget.checked)}
              />
              Fixed only
            </label>
          </>
        ) : (
          <>
            {field("faction", "Faction")}
            {field("variant", "Variant")}
            <label class="all">
              <input
                type="checkbox"
                checked={!!entry.ignoreFieldStrength}
                onChange={(e) => patch("ignoreFieldStrength", e.currentTarget.checked)}
              />
              Exclude from Field Strength
            </label>
            <Select
              label="Carry loadout from"
              value={entry.carryFrom ?? ""}
              choices={[
                ["", "None"],
                ...catalog.units
                  .filter((u) => u.list === entry.list && u.id !== entry.id)
                  .map((u) => [u.id, u.name]),
              ]}
              set={(v) => patch("carryFrom", v)}
            />
            {stats.map((k) => field(k, fields[k]))}
            {field("note", "Limit / note", true)}
            {field(
              "abilities",
              "Abilities · one Name | Explanation per line. Prefix * for once per battle",
              true,
            )}
          </>
        )}
        {field("keywords", "Keywords · comma separated", true)}
      </div>
      {isItem(entry) ? (
        <>
          {refs("units", "Only these units · empty allows the list", catalog.units)}
          {refs("requires", "Required items", catalog.items)}
          {refs("anyOf", "Requires one of", catalog.items)}
          <label class="all">
            <input
              type="checkbox"
              checked={!!entry.campaign}
              onChange={(e) => patch("campaign", e.currentTarget.checked)}
            />
            Campaign only
          </label>
          {refs("conflicts", "Conflicts", catalog.items)}
        </>
      ) : (
        refs("fixed", "Included equipment", catalog.items)
      )}
    </div>
  )
}

const pageSize = 50
export function Manager({ demo = false, close }: { demo?: boolean; close: () => void }) {
  const { book, error } = useBook(demo)
  const [gm, allow] = useState(demo)
  const [draft, setDraft] = useWindowState<{ catalog: Catalog; revision: string } | undefined>(
    "manager-draft",
    undefined,
  )
  const [entry, edit] = useWindowState<Row | undefined>("manager-row", undefined)
  const [editingRevision, begin] = useWindowState("manager-editingRevision", "")
  function openEntry(row: Row) {
    begin(draft?.revision ?? book.revision)
    edit(row)
  }
  const [message, tell] = useState("")
  const [busy, wait] = useState(false)
  const [tab, go] = useWindowState("manager-tab", "Items")
  const [q, search] = useWindowState("manager-q", "")
  const [list, setList] = useWindowState("manager-list", "")
  const [cat, filter] = useWindowState("manager-cat", "")
  const [limit, setLimit] = useWindowState("manager-limit", pageSize)
  const [word, pick] = useWindowState("manager-word", "")
  const [description, describe] = useWindowState("manager-description", "")
  const [title, rename] = useWindowState("manager-title", "")
  useEffect(() => {
    if (demo) return
    let valid = true
    const off = OBR.player.onChange((p) => {
      valid = false
      allow(p.role === "GM")
      if (p.role !== "GM") {
        setDraft(undefined)
        edit(undefined)
        pick("")
        rename("")
        describe("")
      }
    })
    void OBR.player.getRole().then((r) => valid && allow(r === "GM"))
    return () => {
      valid = false
      off()
    }
  }, [demo])
  const c = draft?.catalog ?? book.catalog
  const labels = listNames(c, tab === "Items")
  const items = tab === "Items"
  const all: Row[] = items ? c.items : c.units
  const rows = all.filter(
    (r) =>
      (!list || list === r.list) &&
      (!cat || !isItem(r) || matchesCategory(r, cat)) &&
      matches(r, q, labels.get(r.list)),
  )

  function stage(catalog: Catalog) {
    setDraft({ catalog: validate(catalog), revision: draft?.revision ?? book.revision })
    tell("")
  }
  function modify(row: Row, remove = false) {
    if (entry && editingRevision !== book.revision)
      throw Error("Armoury changed. Cancel and reopen this entry.")
    const key = isItem(row) ? "items" : "units"
    const updated = c[key].filter((r) => r.id !== row.id) as Row[]
    if (!remove) updated.push(row)
    updated.sort((a, b) => a.name.localeCompare(b.name))
    stage({ ...c, [key]: updated })
    edit(undefined)
  }
  function add() {
    const common = {
      id: crypto.randomUUID(),
      list: list || c.units[0]?.list || c.items[0]?.list || "main",
      name: "",
      keywords: "",
      note: "",
      ...zero,
    }
    const parent = c.units.find((u) => u.list === common.list)
    openEntry(
      items
        ? {
            ...common,
            category: categories.find((k) => k === cat) ?? categories[0],
            description: "",
          }
        : {
            ...common,
            faction: parent?.faction ?? "",
            variant: parent?.variant ?? "",
            abilities: "",
            fixed: "",
            movement: "",
            ranged: "",
            melee: "",
            armour: "",
            base: "",
            modelHeight: "",
          },
    )
  }
  async function load(file: File) {
    try {
      if (file.size > catalogByteLimit) throw Error("File too large.")
      const next = parseCatalog(await file.text())
      if (
        await ask(
          "Replace the draft with " +
            next.name +
            "?\n" +
            c.units.length +
            " → " +
            next.units.length +
            " units · " +
            c.items.length +
            " → " +
            next.items.length +
            " items.\n" +
            compare(c, next) +
            "\nReview before publishing. Placed cards stay unchanged.",
        )
      ) {
        stage(next)
        setLimit(pageSize)
        setList("")
        filter("")
        search("")
        go("Units")
      }
    } catch (e) {
      tell(String(e))
    }
  }
  async function commit() {
    if (
      !draft ||
      busy ||
      !gm ||
      !(await ask(
        "Publish this armoury to " +
          (demo ? "this demo" : "everyone in this scene") +
          "? Placed profiles keep their current values.",
      ))
    )
      return
    wait(true)
    try {
      await publish(draft.catalog, draft.revision, demo)
      setDraft(undefined)
      tell("Published successfully.")
    } catch (e) {
      tell(String(e))
    } finally {
      wait(false)
    }
  }
  const leave = async () => {
    if (!(draft || entry) || (await ask("Close without publishing changes?"))) close()
  }
  const outdated = draft && draft.revision !== book.revision
  return (
    <div class="sheet manager">
      <header>
        <WindowTitle busy={busy}>Armoury</WindowTitle>
        <span class="rule" />
        <button onClick={leave}>Close</button>
      </header>
      <div class="paper kit" key={entry?.id ?? "home"}>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {gm && entry ? (
          <EntryEditor row={entry} catalog={c} save={modify} cancel={() => edit(undefined)} />
        ) : (
          <>
            <div class="catalog-name">
              <small>
                {demo ? "Local demo" : "Scene library"} · {gm ? "GM" : "View only"}
              </small>
              <h2>{c.name}</h2>
              <span>
                {c.units.length} units · {c.items.length} items · {Object.keys(c.glossary).length}{" "}
                keywords
              </span>
            </div>
            {gm && (
              <fieldset disabled={busy || !!error}>
                <div class="toolbar">
                  <label class="file">
                    <Upload />
                    Import JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => {
                        const f = e.currentTarget.files?.[0]
                        e.currentTarget.value = ""
                        if (f) void load(f)
                      }}
                    />
                  </label>
                  <button
                    onClick={() => {
                      const a = document.createElement("a")
                      const type = "application/json"
                      const pretty = new Blob([JSON.stringify(c, null, 2)], { type })
                      a.href = URL.createObjectURL(
                        pretty.size <= catalogByteLimit
                          ? pretty
                          : new Blob([JSON.stringify(c)], { type }),
                      )
                      a.download = "armoury.json"
                      a.click()
                      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
                    }}
                  >
                    <Download />
                    Export
                  </button>
                  <button
                    onClick={async () => {
                      const name = (await ask("Armoury name", c.name))?.trim()
                      if (name) stage({ ...c, name })
                    }}
                  >
                    Rename
                  </button>
                </div>
                {draft && (
                  <div class="form-actions">
                    <b>{outdated ? "Stale draft" : "Draft"}</b>
                    <button
                      onClick={async () => {
                        if (await ask("Discard this draft?")) {
                          setDraft(undefined)
                          tell("")
                        }
                      }}
                    >
                      Discard
                    </button>
                    <button class="primary" disabled={!!outdated} onClick={commit}>
                      Publish
                    </button>
                  </div>
                )}
              </fieldset>
            )}
            {!book.revision && !draft && (
              <p class="warning">
                {gm
                  ? "Import a catalogue or create entries, then publish to share them."
                  : "The GM has not published an armoury yet."}
              </p>
            )}
            <div class="tabs">
              {["Items", "Units", "Limits", "Glossary"].map((t) => (
                <button
                  aria-pressed={t === tab}
                  onClick={() => {
                    if (
                      (t === "Limits" || t === "Units") &&
                      list &&
                      !c.units.some((u) => u.list === list)
                    )
                      setList("")
                    setLimit(pageSize)
                    go(t)
                    search("")
                    filter("")
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <SearchBox
              value={q}
              set={(v) => {
                setLimit(pageSize)
                search(v)
              }}
            />
            {tab === "Limits" ? (
              <fieldset disabled={busy || !!error}>
                <LimitList
                  catalog={c}
                  gm={gm}
                  list={list}
                  setList={setList}
                  query={q}
                  save={stage}
                />
              </fieldset>
            ) : tab === "Glossary" ? (
              <>
                {gm && (
                  <details class="tune" open={!!word}>
                    <summary>{word ? "Edit keyword" : "Add keyword"}</summary>
                    <div class="inputs">
                      <label>
                        Keyword
                        <input value={title} onInput={(e) => rename(e.currentTarget.value)} />
                      </label>
                      <label>
                        Explanation
                        <textarea
                          value={description}
                          onInput={(e) => describe(e.currentTarget.value)}
                        />
                      </label>
                    </div>
                    <button
                      disabled={
                        !title.trim() || !description.trim() || title.trim() in Object.prototype
                      }
                      onClick={() => {
                        const glossary = { ...c.glossary }
                        if (title.trim() !== word && Object.hasOwn(glossary, title.trim()))
                          return tell("Keyword already exists.")
                        delete glossary[word]
                        glossary[title.trim()] = description.trim()
                        stage({ ...c, glossary })
                        pick("")
                        rename("")
                        describe("")
                      }}
                    >
                      Keep keyword
                    </button>
                  </details>
                )}
                {Object.entries(c.glossary)
                  .filter(([k]) => k.toLowerCase().includes(q.toLowerCase()))
                  .map(([k, v]) => (
                    <article class="offer">
                      <div>
                        <strong>{k}</strong>
                        <p>{v}</p>
                      </div>
                      {gm && (
                        <div class="offer-price">
                          <button
                            aria-label={"Edit " + k}
                            onClick={() => {
                              pick(k)
                              rename(k)
                              describe(v)
                              document.querySelector(".manager .paper")?.scrollTo(0, 0)
                            }}
                          >
                            <Pencil />
                          </button>
                          <button
                            aria-label={"Delete " + k}
                            onClick={async () => {
                              if (await ask("Delete " + k + "?")) {
                                const glossary = { ...c.glossary }
                                delete glossary[k]
                                stage({ ...c, glossary })
                                pick("")
                                rename("")
                                describe("")
                              }
                            }}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
              </>
            ) : (
              <>
                <div class="inputs filters">
                  <Select
                    wrap
                    label="List"
                    value={list}
                    set={(v) => {
                      setLimit(pageSize)
                      setList(v)
                    }}
                    choices={[["", "All lists"], ...labels]}
                  />
                  {items && (
                    <Select
                      label="Category"
                      value={cat}
                      set={(v) => {
                        setLimit(pageSize)
                        filter(v)
                      }}
                      choices={[["", "All categories"], ...categories.map((t) => [t, t])]}
                    />
                  )}
                </div>
                <div class="row">
                  <h3>
                    <BookOpen />
                    {tab} · {rows.length}
                  </h3>
                  {gm && (
                    <button onClick={add}>
                      <Plus />
                      Add {items ? "item" : "unit"}
                    </button>
                  )}
                </div>
                {rows.slice(0, limit).map((o) => (
                  <article class="offer" key={o.id}>
                    <div>
                      <small>{labels.get(o.list) ?? o.list}</small>
                      {isItem(o) ? (
                        <OfferInfo o={o} />
                      ) : (
                        <>
                          <strong>{o.name}</strong>
                          <p>{o.keywords}</p>
                          <details>
                            <summary>Profile</summary>
                            {stats.map((k) => (
                              <p>
                                {fields[k]} · {o[k] || "—"}
                              </p>
                            ))}
                            {o.abilities.split("\n").map((a) => (
                              <p>{a}</p>
                            ))}
                          </details>
                        </>
                      )}
                    </div>
                    <div class="offer-price">
                      <b>{isItem(o) && o.unpriced ? "Unpriced" : price(o)}</b>
                      {gm && (
                        <div>
                          <button aria-label={"Edit " + o.name} onClick={() => openEntry(o)}>
                            <Pencil />
                          </button>
                          <button
                            aria-label={"Delete " + o.name}
                            onClick={async () => {
                              if (await ask("Remove " + o.name + " from the draft?"))
                                try {
                                  modify(o, true)
                                } catch (e) {
                                  tell(String(e))
                                  document.querySelector(".manager .paper")?.scrollTo(0, 0)
                                }
                            }}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
                {limit < rows.length && (
                  <button onClick={() => setLimit(limit + pageSize)}>
                    Show more · {limit} of {rows.length}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
