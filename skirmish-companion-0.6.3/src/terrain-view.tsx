import OBR, { type Image, type Item } from "@owlbear-rodeo/sdk"
import { useEffect, useState, useRef, useMemo } from "preact/hooks"
import {
  ChevronRight,
  Download,
  LockKeyhole,
  MapPin,
  Minus,
  Plus,
  Ruler,
  Trash2,
  Upload,
  X,
} from "lucide-preact"
import { useMode } from "./sheet.tsx"
import { ns } from "./model.ts"
import { WindowTitle, useWindowState } from "./move.tsx"
import { ask } from "./dialog.ts"
import { Select } from "./loadout.tsx"
import {
  displayMode,
  bind,
  categories,
  isProp,
  letters,
  libraryKey,
  measurementText,
  newProfile,
  overlayKey,
  parts,
  propScale,
  quarter,
  readBook,
  readPiece,
  statuses,
  terrainKey,
  traits,
  validateBook,
  finishPiece,
  finishProfile,
  parseInches,
  type InchInput,
  type Measure,
  type TerrainBook,
  type TerrainProfile,
  type Piece,
} from "./terrain.ts"
import "./terrain.css"

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const options = (a: readonly string[]) => a.map((t) => [t, t])
function message(e: unknown) {
  const detail = e && typeof e === "object" && "message" in e ? e.message : e
  if (typeof detail !== "string" || !detail.trim())
    return "Terrain operation failed. Check scene and prop permissions."
  return /permission denied/i.test(detail)
    ? detail + " — Check scene and prop permissions with the GM."
    : detail
}
const scroll = () => document.querySelector(".paper")?.scrollTo(0, 0)
function Inches({
  label,
  value,
  set,
  min,
  max,
  optional,
  stepper,
}: {
  label: string
  value?: InchInput
  set: (v: InchInput) => void
  min?: number
  max?: number
  optional?: boolean
  stepper?: boolean
}) {
  const n = parseInches(value ?? "")
  const valid =
    (optional && (value === undefined || value === "")) ||
    (quarter(n) && n >= (min ?? -10000) && n <= (max ?? 10000))
  return (
    <label class="tr-number">
      {label}
      <span>
        {stepper && (
          <button
            type="button"
            aria-label={"Decrease " + label}
            disabled={!quarter(n) || n - 0.25 < (min ?? -10000)}
            onClick={() => set(n - 0.25)}
          >
            <Minus />
          </button>
        )}
        <input
          aria-label={label}
          type="text"
          inputMode="decimal"
          aria-invalid={!valid}
          required={!optional}
          placeholder={optional ? "—" : ""}
          value={value ?? ""}
          onInput={(e) => set(e.currentTarget.value)}
        />
        {stepper && (
          <button
            type="button"
            aria-label={"Increase " + label}
            disabled={!quarter(n) || n + 0.25 > (max ?? 10000)}
            onClick={() => set(n + 0.25)}
          >
            <Plus />
          </button>
        )}
      </span>
    </label>
  )
}
function ProfileHeader({ p }: { p: TerrainProfile }) {
  return (
    <>
      <small>
        {p.category} {p.system && " · " + p.system}
        {p.part !== "Standalone" && " · " + p.part}
      </small>
      <h2>{p.name}</h2>
      <div class="tr-size">
        <Ruler /> {p.length}″ × {p.width}″
      </div>
      <div class="tr-tags">
        {p.traits.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      {p.notes && <p class="tr-notes">{p.notes}</p>}
    </>
  )
}
function ProfileEditor({
  p,
  set,
  save,
  cancel,
}: {
  p: TerrainProfile<InchInput>
  set: (p: TerrainProfile<InchInput>) => void
  save: () => void
  cancel: () => void
}) {
  const patch = (changes: Partial<TerrainProfile<InchInput>>) => set({ ...p, ...changes })
  const update = (index: number, delta: Partial<Measure<InchInput>>) =>
    patch({ points: p.points.map((m, i) => (i === index ? { ...m, ...delta } : m)) })
  const spare = [...letters].filter((l) => !p.points.some((m) => m.letter === l))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <h2>Terrain profile</h2>
      <div class="tr-grid">
        <label>
          Name
          <input
            required
            maxLength={80}
            value={p.name}
            onInput={(e) => patch({ name: e.currentTarget.value })}
          />
        </label>
        <label>
          Category
          <input
            required
            list="tr-categories"
            maxLength={80}
            value={p.category}
            onInput={(e) => patch({ category: e.currentTarget.value })}
          />
        </label>
        <datalist id="tr-categories">
          {categories.map((c) => (
            <option value={c} />
          ))}
        </datalist>
        <Inches label="Length (″)" value={p.length} min={0.25} set={(v) => patch({ length: v })} />
        <Inches label="Width (″)" value={p.width} min={0.25} set={(v) => patch({ width: v })} />
      </div>
      <h3>Properties</h3>
      <div class="tr-tags">
        {traits.map((t) => (
          <button
            type="button"
            aria-pressed={p.traits.includes(t)}
            onClick={() =>
              patch({
                traits: p.traits.includes(t) ? p.traits.filter((s) => s !== t) : [...p.traits, t],
              })
            }
          >
            {t}
          </button>
        ))}
      </div>
      <details>
        <summary>Modular terrain & notes</summary>
        <div class="tr-grid">
          <label>
            System
            <input
              value={p.system}
              maxLength={80}
              placeholder="Trench"
              onInput={(e) => patch({ system: e.currentTarget.value })}
            />
          </label>
          <Select
            label="Piece type"
            value={p.part}
            choices={options(parts)}
            set={(part) => patch({ part: part as TerrainProfile["part"] })}
          />
        </div>
        <label>
          Notes
          <textarea
            maxLength={800}
            value={p.notes}
            onInput={(e) => patch({ notes: e.currentTarget.value })}
          />
        </label>
      </details>
      <h3>Measurements</h3>
      <p class="tr-help">
        Match the letters on your PNG. Use 0.25″ steps, including negative values. Limits are
        optional.
      </p>
      {p.points.map((m, i) => (
        <div class="tr-box" key={i}>
          <div class="tr-line">
            <select
              aria-label={"Marker " + (i + 1)}
              value={m.letter}
              onChange={(e) => update(i, { letter: e.currentTarget.value })}
            >
              {[...letters].map((l) => (
                <option disabled={m.letter !== l && !spare.includes(l)} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <input
              aria-label={"Label " + m.letter}
              placeholder="Wall height"
              required
              maxLength={80}
              value={m.name}
              onInput={(e) => update(i, { name: e.currentTarget.value })}
            />
            <button
              type="button"
              aria-label={"Remove " + m.letter}
              onClick={() => patch({ points: p.points.filter((_, j) => j !== i) })}
            >
              <Trash2 />
            </button>
          </div>
          <div class="tr-range">
            <Inches
              label={"Default " + m.letter}
              value={m.value}
              set={(v) => update(i, { value: v })}
            />
            <Inches
              label={"Min " + m.letter}
              optional
              value={m.min}
              set={(min) => update(i, { min })}
            />
            <Inches
              label={"Max " + m.letter}
              optional
              value={m.max}
              set={(max) => update(i, { max })}
            />
          </div>
          <label class="tr-check">
            <input
              type="checkbox"
              checked={m.editable}
              onChange={(e) => update(i, { editable: e.currentTarget.checked })}
            />
            Editable during placement
          </label>
        </div>
      ))}
      <button
        type="button"
        disabled={!spare.length}
        onClick={() =>
          patch({ points: [...p.points, { letter: spare[0], name: "", value: 0, editable: true }] })
        }
      >
        <Plus />
        Add measurement
      </button>
      <div class="tr-actions">
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        <button class="primary">Save profile</button>
      </div>
    </form>
  )
}

type Run = (job: () => Promise<void>) => void
type Props = { data: Record<string, unknown>; items: Item[]; gm: boolean; target?: string }
function Card({ item, book, gm, run }: { item: Image; book: TerrainBook; gm: boolean; run: Run }) {
  let saved: Piece | undefined
  try {
    saved = readPiece(item)
  } catch (e) {
    return <p role="alert">{message(e)}</p>
  }
  return <CardBody key={item.id} {...{ item, book, gm, run, saved }} />
}
function CardBody({
  item,
  book,
  gm,
  run,
  saved,
}: {
  item: Image
  book: TerrainBook
  gm: boolean
  run: Run
  saved?: Piece
}) {
  const [draft, set] = useWindowState<
    { original?: Piece; piece: Piece<InchInput>; fit: boolean } | undefined
  >("prop-draft", undefined)
  useEffect(() => {
    if (!gm) set(undefined)
  }, [gm])
  const p = gm && draft ? draft.piece : saved
  const original = draft ? draft.original : saved
  const selected = book.profiles.find((t) => t.id === p?.profile.id)
  const stale = !!draft && !same(original, saved)
  function patch(changes: Partial<Piece<InchInput>>, fit = draft?.fit ?? false) {
    if (p) set({ original, piece: { ...p, ...changes }, fit })
  }
  function commit(remove = false) {
    run(async () => {
      if (remove && !(await ask("Unlink this prop? Its size and position will stay unchanged.")))
        return
      const piece = remove || !p ? undefined : finishPiece(p)
      if (piece && (!saved || !same(piece.profile, saved.profile))) {
        const current = readBook(await OBR.scene.getMetadata())
        if (!current.profiles.some((t) => same(t, piece.profile)))
          throw Error("Profile changed. Select it again.")
      }
      if ((await OBR.player.getRole()) !== "GM" || !(await OBR.scene.isReady()))
        throw Error("Only the GM may change terrain.")
      const fit = !!draft?.fit && !remove
      await OBR.scene.items.updateItems<Image>([item.id], (rows) => {
        const row = rows[0]
        if (!row || !isProp(row) || !same(readPiece(row), original))
          throw Error("Prop changed. Cancel and review.")
        if (piece) {
          row.metadata[terrainKey] = piece
          if (fit) row.scale = propScale(row, piece.profile)
        } else delete row.metadata[terrainKey]
      })
      const [result] = await OBR.scene.items.getItems([item.id])
      if (!result || !same(readPiece(result), piece))
        throw Error("Save not confirmed. Check prop permissions.")
      set(undefined)
    })
  }
  return (
    <>
      <p class="tr-help">Prop · {item.name}</p>
      {gm && (
        <Select
          label="Terrain profile"
          value={selected?.id ?? ""}
          choices={[
            [
              "",
              book.profiles.length ? "Choose a profile" : "Create a profile under Battle → Terrain",
            ],
            ...book.profiles.map((t) => [t.id, t.name + " · " + t.category]),
          ]}
          set={(id) => {
            const t = book.profiles.find((t) => t.id === id)
            if (t) set({ original, piece: bind(t, item.id), fit: false })
            else set(undefined)
          }}
        />
      )}
      {p ? (
        <>
          <div class="tr-box">
            <ProfileHeader p={p.profile} />
            {gm ? (
              <Select
                label="Availability"
                value={p.status}
                choices={options(statuses)}
                set={(status) => patch({ status: status as Piece["status"] })}
              />
            ) : (
              <p>{p.status}</p>
            )}
            {p.profile.points.map((m) => (
              <div class="tr-point" key={m.letter}>
                <b>{m.letter}</b>
                <span>
                  {m.name}
                  {!m.editable && <LockKeyhole aria-label="Fixed during placement" />}
                </span>
                {gm ? (
                  <Inches
                    stepper
                    label={m.letter + " (″)"}
                    min={m.min}
                    max={m.max}
                    value={p.values[m.letter]}
                    set={(v) => patch({ values: { ...p.values, [m.letter]: v } })}
                  />
                ) : (
                  <strong>{p.values[m.letter]}″</strong>
                )}
              </div>
            ))}
          </div>
          {gm && (
            <>
              {!selected && <p>Profile removed from the library. This copy keeps its values.</p>}
              {selected && !same(selected, p.profile) && (
                <button
                  onClick={() =>
                    set({
                      original,
                      piece: { ...bind(selected, item.id), status: p.status },
                      fit: false,
                    })
                  }
                >
                  Load latest profile & defaults
                </button>
              )}
              <details>
                <summary>Availability & locks</summary>
                <p class="tr-help">
                  Stored keeps the piece in reserve. Available releases it to the pool. Fixed marks
                  scenery already on the table. Native locks are unchanged. The padlock marks values
                  fixed for players during placement.
                </p>
              </details>
              <label class="tr-check">
                <input
                  type="checkbox"
                  checked={!!draft?.fit}
                  onChange={(e) => patch({}, e.currentTarget.checked)}
                />
                Resize PNG to profile on save
              </label>
              {draft?.fit && (
                <p class="tr-help">
                  Assumes 1 grid cell = 1″. Fits the entire PNG including transparent margins.
                  Different proportions stretch the image.
                </p>
              )}
              {stale && <p role="alert">Prop changed. Cancel to see the latest values.</p>}
              <div class="tr-actions">
                {draft ? (
                  <>
                    <button onClick={() => set(undefined)}>Cancel</button>
                    <button class="primary" disabled={stale} onClick={() => commit()}>
                      Save terrain
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => commit(true)}>Unlink</button>
                    <button onClick={() => patch({ values: bind(p.profile, item.id).values })}>
                      Restore defaults
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <p class="tr-help">
          No terrain profile assigned.{" "}
          {gm ? "Choose a library entry to link this prop." : "Ask the GM to assign a profile."}
        </p>
      )}
    </>
  )
}

export function Terrain({ data, items, gm, target }: Props) {
  const [draft, setDraft] = useWindowState<
    { base: TerrainBook; p: TerrainProfile<InchInput> } | undefined
  >("terrain-draft", undefined)
  const [pool, showPool] = useWindowState("terrain-pool", false)
  const [picked, pick] = useWindowState("terrain-item", "")
  const [busy, work] = useState(false)
  const [error, fail] = useState("")
  const [notice, notify] = useState("")
  const [display, toggle] = useState(displayMode)
  const alive = useRef(true)
  useEffect(() => {
    const refresh = (e: StorageEvent) => {
      if (e.key === overlayKey) toggle(displayMode())
    }
    window.addEventListener("storage", refresh)
    return () => {
      alive.current = false
      window.removeEventListener("storage", refresh)
    }
  }, [])
  useEffect(() => {
    if (!gm) setDraft(undefined)
  }, [gm])
  const props = useMemo(() => items.filter(isProp).filter((i) => gm || i.visible), [items, gm])
  const pieces = useMemo(
    () =>
      target
        ? []
        : props.flatMap((i) => {
            try {
              const p = readPiece(i)
              return p && (gm || p.status !== "Stored") ? [{ i, p }] : []
            } catch {
              return []
            }
          }),
    [props, target, gm],
  )
  let book: TerrainBook
  try {
    book = readBook(data)
  } catch (e) {
    return <p role="alert">{message(e)}</p>
  }

  const selected = props.find((i) => i.id === (target || picked))

  function run(job: () => Promise<void>) {
    if (busy) return
    work(true)
    fail("")
    notify("")
    void job()
      .catch((e) => {
        fail(message(e))
        scroll()
      })
      .finally(() => work(false))
  }
  async function publish(next: TerrainBook, base = book) {
    validateBook(next)
    if (!alive.current || (await OBR.player.getRole()) !== "GM" || !(await OBR.scene.isReady()))
      throw Error("Only a GM can save profiles.")
    if (!same(readBook(await OBR.scene.getMetadata()), base))
      throw Error("Library changed. Cancel and reopen before saving.")
    if (!alive.current) return
    await OBR.scene.setMetadata({ [libraryKey]: next })
    if (!same(readBook(await OBR.scene.getMetadata()), next))
      throw Error("Save not confirmed. Review the library.")
    setDraft(undefined)
    notify("Library saved. Existing props keep their values.")
    scroll()
  }
  function start(p: TerrainProfile) {
    setDraft({ p, base: book })
    fail("")
    notify("")
    scroll()
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(book, null, 2)], { type: "application/json" }),
    )
    const a = document.createElement("a")
    a.href = url
    a.download = "Terrain-Library.json"
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <fieldset class="terrain" disabled={busy}>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {target || picked ? (
        <>
          {!target && (
            <button
              onClick={() => {
                pick("")
                fail("")
              }}
            >
              Back to props
            </button>
          )}
          {selected ? (
            <Card item={selected} book={book} gm={gm} run={run} />
          ) : (
            <p>Prop unavailable.</p>
          )}
        </>
      ) : gm && draft ? (
        <ProfileEditor
          p={draft.p}
          set={(p) => setDraft({ ...draft, p })}
          cancel={() => {
            setDraft(undefined)
            fail("")
            scroll()
          }}
          save={() =>
            run(async () => {
              const p = finishProfile(draft!.p)
              const a = draft!.base.profiles
              await publish(
                {
                  version: 1,
                  profiles: a.some((t) => t.id === p.id)
                    ? a.map((t) => (t.id === p.id ? p : t))
                    : [...a, p],
                },
                draft!.base,
              )
            })
          }
        />
      ) : (
        <>
          <div class="tr-bar">
            <button aria-pressed={!pool} onClick={() => showPool(false)}>
              Library · {book.profiles.length}
            </button>
            <button aria-pressed={pool} onClick={() => showPool(true)}>
              Props · {pieces.length}
            </button>
          </div>
          <Select
            label="My terrain overlays"
            value={display}
            choices={options(["Off", "Selected", "All"])}
            set={(v) => {
              try {
                localStorage.setItem(overlayKey, v)
                toggle(v)
              } catch {
                fail("Allow local storage to change overlays.")
              }
            }}
          />
          {pool ? (
            <>
              <h2>Scene props</h2>
              <p class="tr-help">
                {gm
                  ? "Link an image from its Prop menu → Terrain Card. Each copy can have its own values."
                  : "Select a prop to read its measurements."}
              </p>
              {statuses.map((status) => {
                const group = pieces.filter((t) => t.p.status === status)
                if (!group.length) return null
                return (
                  <>
                    <h3>
                      {status} · {group.length}
                    </h3>
                    {group.map(({ i, p }) => (
                      <button
                        class="tr-row"
                        key={i.id}
                        onClick={() => {
                          pick(i.id)
                          scroll()
                        }}
                      >
                        <MapPin />
                        <span>
                          {p.profile.name} · {i.name}
                          <small>{measurementText(p).join("   ")}</small>
                        </span>
                        <ChevronRight />
                      </button>
                    ))}
                  </>
                )
              })}
              {!pieces.length && <p>No linked props available.</p>}
            </>
          ) : (
            <>
              <h2>Terrain library</h2>
              <p class="tr-help">
                Shared by this scene. Link a profile from a Prop’s Terrain Card. Measurements follow
                the letters printed on your image.
              </p>
              <div class="tr-tools">
                {gm && (
                  <>
                    <button class="primary" onClick={() => start(newProfile())}>
                      <Plus />
                      New profile
                    </button>
                    <label class="file">
                      <Upload />
                      Import
                      <input
                        aria-label="Import terrain JSON"
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0]
                          e.currentTarget.value = ""
                          if (file)
                            run(async () => {
                              if (file.size > 512000) throw Error("File too large.")
                              const next = validateBook(JSON.parse(await file.text()))
                              if (
                                await ask(
                                  "Replace " +
                                    book.profiles.length +
                                    " profiles with " +
                                    next.profiles.length +
                                    " imported profiles? Linked props keep their current values.",
                                )
                              )
                                await publish(next)
                            })
                        }}
                      />
                    </label>
                  </>
                )}
                <button disabled={!book.profiles.length} onClick={download}>
                  <Download />
                  Export
                </button>
              </div>
              {!book.profiles.length && (
                <p class="tr-box">
                  {gm
                    ? "Create your first profile or import a terrain library."
                    : "The GM has not added any profiles yet."}
                </p>
              )}
              {book.profiles.map((p) => (
                <details class="tr-box" key={p.id}>
                  <summary>
                    {p.name}
                    <small>
                      {p.category} · {p.length}″ × {p.width}″
                    </small>
                  </summary>
                  <div class="tr-tags">
                    {p.traits.map((t) => (
                      <span>{t}</span>
                    ))}
                  </div>
                  {p.notes && <p class="tr-notes">{p.notes}</p>}
                  {p.points.map((m) => (
                    <div class="tr-point">
                      <b>{m.letter}</b>
                      <span>
                        {m.name}
                        {!m.editable && <LockKeyhole />}
                      </span>
                      <strong>{m.value}″</strong>
                    </div>
                  ))}
                  {gm && (
                    <div class="tr-tools">
                      <button onClick={() => start(p)}>Edit</button>
                      <button
                        onClick={() =>
                          start({
                            ...p,
                            id: crypto.randomUUID(),
                            name: p.name.slice(0, 73) + " (copy)",
                          })
                        }
                      >
                        Duplicate
                      </button>
                      <button
                        onClick={() =>
                          run(async () => {
                            if (
                              await ask(
                                "Remove " +
                                  p.name +
                                  " from the library? Linked props stay unchanged.",
                              )
                            )
                              await publish({
                                version: 1,
                                profiles: book.profiles.filter((t) => t.id !== p.id),
                              })
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </details>
              ))}
            </>
          )}
        </>
      )}
    </fieldset>
  )
}

export function TerrainCard({ target }: { target: string }) {
  const [data, setData] = useState<Record<string, unknown>>()
  const [items, setItems] = useState<Item[]>([])
  const [gm, allow] = useState(false)
  const [err, fail] = useState("")
  const { mobile, picker } = useMode()
  const close = () => void OBR.popover.close(ns + "/terrain")
  useEffect(() => {
    let active = true,
      changed = false,
      loaded = false
    const update = (list: Item[]) => setItems(list.filter((i) => i.id === target))
    const off = [
      OBR.scene.onReadyChange(() => {
        active = false
        close()
      }),
      OBR.player.onChange((p) => allow(p.role === "GM")),
      OBR.scene.onMetadataChange((d) => {
        loaded = true
        setData(d)
      }),
      OBR.scene.items.onChange((i) => {
        changed = true
        update(i)
      }),
    ]
    void Promise.all([
      OBR.scene.getMetadata(),
      OBR.scene.items.getItems([target]),
      OBR.player.getRole(),
    ])
      .then(([d, i, r]) => {
        if (active) {
          if (!changed) update(i)
          allow(r === "GM")
          if (!loaded) setData(d)
        }
      })
      .catch((e) => fail(message(e)))
    return () => {
      active = false
      off.forEach((f) => f())
    }
  }, [target])
  return (
    <div class={"sheet " + (mobile ? "mobile" : "")}>
      <header>
        <WindowTitle>Terrain card</WindowTitle>
        {picker}
        <button aria-label="Close" class="close" onClick={close}>
          <X />
        </button>
      </header>
      <div class="paper kit">
        {data ? <Terrain {...{ target, items, data, gm }} /> : <p>{err || "Loading prop…"}</p>}
      </div>
    </div>
  )
}
