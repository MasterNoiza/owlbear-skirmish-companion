import { mirrorPrivate } from "./sync.ts"
import { sameIds } from "./linked.ts"
import { Library } from "./library.tsx"
import { markerIcons } from "./markerIcons.ts"
import { useState } from "preact/hooks"
import { BookOpen, RefreshCw, SlidersHorizontal } from "lucide-preact"
import { blank, ns, read, type Unit, badges } from "./model.ts"
import { Sheet } from "./sheet.tsx"
import "./demo.css"
import { Manager } from "./manager.tsx"
import { fetchBook } from "./catalog.ts"
import { applyOperation } from "./armoury.ts"

function fixture(index: number) {
  const unit = blank(index ? "Line Guard" : "Vanguard Sergeant")
  Object.assign(unit.profile, {
    model: index ? "Ivo Thorne" : "Mara Voss",
    faction: "Ashen Concord",
    warband: "The Ninth Watch",
    movement: "6″",
    ranged: "+1 D",
    melee: index ? "—" : "+2 D",
    armour: "−1",
    base: "32 mm",
    modelHeight: index ? "35 mm" : "38 mm",
    ducats: index ? "45" : "85",
    glory: index ? "0" : "2",
    weapons: [
      {
        Name: "Watch carbine",
        Type: "Ranged",
        Range: "18″",
        Dice: "+1 D",
        Injury: "—",
        Keywords: "Two-handed",
      },
      ...(index
        ? []
        : [
            {
              Name: "Sapper’s blade",
              Type: "Melee",
              Range: "Contact",
              Dice: "—",
              Injury: "+1",
              Keywords: "Light",
            },
          ]),
    ],
    armor: [{ Name: "Watch cuirass", "Injury modifier": "−1", Keywords: "Reinforced" }],
    equipment: [{ Name: "Field mask", Description: "Brass filter with a spare cartridge." }],
    keywords: [{ Name: "Infantry" }, { Name: "Watchkeeper" }],
    abilities: [{ Name: "Signal flare", Description: "Carries a flare to signal the watch." }],
  })
  Object.assign(unit.state, { blood: index ? 0 : 2, blessing: 1, tracking: !index })
  return unit
}
const slot = ns + "/demo/v1/"
function load(index: number) {
  const data = localStorage.getItem(slot + index)
  return data ? read(JSON.parse(data))! : fixture(index)
}
export function Demo() {
  const [index, select] = useState(0)
  const [view, setView] = useState("card")
  const [items, setItems] = useState(() =>
    [0, 1].map((i) => {
      try {
        return load(i)
      } catch {
        return fixture(i)
      }
    }),
  )
  const unit = items[index]
  function update(next: Unit, at = index) {
    localStorage.setItem(slot + at, JSON.stringify(next))
    setItems((old) => old.map((u, i) => (i === at ? next : u)))
  }
  function canLeave() {
    return (
      !document.querySelector(".editor, .manager, .library.dirty") || confirm("Discard unsaved edits?")
    )
  }
  return (
    <main class="demo">
      <nav>
        <img src="./crest.svg" alt="" />
        Skirmish Companion<span>Local demo</span>
      </nav>
      <div class="workspace">
        <section class="map">
          <div class="maptop">
            <span>Token preview</span>
            <button
              title="Reset selected demo unit"
              aria-label="Reset demo unit"
              onClick={() => {
                if (confirm("Reset this fictional unit and discard edits?")) {
                  update(fixture(index))
                  setView("")
                }
              }}
            >
              <RefreshCw />
            </button>
          </div>
          <div class="mini">
            <button
              class={"model m" + index}
              aria-label="Open selected statblock"
              onClick={() => canLeave() && setView("card")}
            >
              <img src="./sentry.svg" alt="Illustrated sentry" />
            </button>
            <div class="badges">
              {badges(unit.state).map(({ text, color, marker }) => {
                const Icon = marker && markerIcons[marker]
                return (
                  <span style={{ background: color }}>
                    {Icon && <Icon aria-label={marker} />} {text}
                  </span>
                )
              })}
            </div>
          </div>
          <div class="actions">
            <div class="chooser">
              {items.map((u, i) => (
                <button
                  aria-pressed={i === index}
                  onClick={() => {
                    if (i !== index && canLeave()) {
                      select(i)
                      setView("card")
                    }
                  }}
                >
                  <span>0{i + 1}</span> {u.profile.model || u.profile.unit}
                </button>
              ))}
            </div>
            <div class="choices">
              <button
                aria-pressed={view === "controls"}
                onClick={() => canLeave() && setView("controls")}
              >
                <SlidersHorizontal />
                Token Controls
              </button>
              <button aria-pressed={view === "card"} onClick={() => canLeave() && setView("card")}>
                <BookOpen />
                Statblock
              </button>
              <button aria-pressed={view === "manager"} onClick={() => canLeave() && setView("manager")}>
                Armoury
              </button>
              <button aria-pressed={view === "library"} onClick={() => canLeave() && setView("library")}>
                Warbands
              </button>
            </div>
          </div>
        </section>
        {view === "library" ? (
          <Library
            demo={{
              id: String(index),
              units: items,
              update: (i, u) => update(u, i),
              assign: async (op) => update(applyOperation(load(index), op, true, await fetchBook(true))),
            }}
            close={() => setView("card")}
          />
        ) : view === "manager" ? (
          <Manager demo close={() => setView("card")} />
        ) : view ? (
          <Sheet
            demo
            onLibrary={() => setView("library")}
            onExpand={() => setView("card")}
            key={index + view}
            compact={view === "controls"}
            session={{
              unit,
              id: String(index),
              name: "Sentry",
              gm: true,
              writable: true,
              close: () => setView(""),
              save: async (op) => {
                const book = "select" in op ? await fetchBook(true) : undefined
                const old = load(index)
                const next = applyOperation(old, op, true, book)
                const kit = next.profile.kit,
                  link = kit?.settings.link
                if (
                  book &&
                  kit &&
                  link &&
                  (!link.token || link.token === String(index)) &&
                  old.profile.kit &&
                  !sameIds(old.profile.kit.ids, kit.ids)
                ) {
                  mirrorPrivate("demo", next, book, old.profile.kit.ids)
                }
                update(next)
              },
            }}
          />
        ) : (
          <div class="standby">
            <BookOpen size={36} />
            Select a token to open its statblock.
          </div>
        )}
      </div>
      <footer>Local demo · Saved in this browser only</footer>
    </main>
  )
}
