import { privateListener } from "./sync.ts"
import { listenForMoves, openWindow, viewport } from "./windows.ts"
import OBR, {
  buildLabel,
  isLabel,
  isPath,
  type Path,
  type Item,
  type Image,
  type Label,
  type ContextMenuContext,
} from "@owlbear-rodeo/sdk"
import { markerPaths } from "./markerPaths.ts"
import { badges, key, ns, read, type State, type Badge } from "./model.ts"
import { accessible, character, windowId } from "./owl.ts"

const overlay = ns + "/overlay"
const url = (file: string) => new URL(file, location.href).href
let lastNotice = 0
function report(error: unknown, operation = "Extension") {
  let detail = String(error)
  if (error instanceof Error) detail = error.message
  else if (typeof error === "object") {
    try {
      detail = JSON.stringify(error)
    } catch {
      /* Keep the original error below. */
    }
  }
  console.error(`[Skirmish 0.5.0] ${operation}: ${detail}`, error)
  if (Date.now() - lastNotice > 10000) {
    lastNotice = Date.now()
    void OBR.notification
      .show(`Skirmish Companion: ${operation} failed. See console.`, "ERROR")
      .catch((e) => console.warn("Skirmish notification failed", e))
  }
}

async function open({ items }: ContextMenuContext, view: "card" | "controls" | "read") {
  if (items.length !== 1 || !accessible(items[0], (await OBR.player.getRole()) === "GM")) return
  const target = new URL(url("index.html"))
  target.searchParams.set("token", items[0].id)
  target.searchParams.set("view", view)
  const screen = await viewport()
  await OBR.popover.close(windowId).catch(() => {})
  await openWindow(target, screen, view === "controls" && !!items[0].metadata[key])
}

function textOnly(b: Badge) {
  return b.marker
    ? { sin: "♨", blood: "💧", blessing: "☀", infection: "☣" }[b.marker] + " " + b.text
    : b.text
}
function labels(item: Image, state: State, dpi: number, zoom: number | undefined, icons: boolean) {
  const ratio = dpi / item.grid.dpi
  const dx = (item.image.width / 2 - item.grid.offset.x) * ratio * item.scale.x
  const dy = (item.image.height / 2 - item.grid.offset.y) * ratio * item.scale.y
  const angle = (item.rotation * Math.PI) / 180
  const x = item.position.x + dx * Math.cos(angle) - dy * Math.sin(angle)
  const y = item.position.y + dx * Math.sin(angle) + dy * Math.cos(angle)
  const radius =
    (Math.max(
      item.image.width * Math.abs(item.scale.x),
      item.image.height * Math.abs(item.scale.y),
    ) *
      ratio) /
    2
  // Native labels keep a fixed screen size. Convert pixel offsets to scene
  // coordinates so the gap and space for the name follow the local camera.
  const entries = badges(state)
  const cells: Badge[] = zoom
    ? entries
    : [{ text: entries.map(textOnly).join("  ·  "), color: "#303b3c" }]
  const widths = cells.map((b) =>
    b.marker && icons ? 30 + b.text.length * 9 : Math.max(26, 12 + textOnly(b).length * 9),
  )
  const scale = zoom ?? 1
  const gap = item.textItemType === "LABEL" && item.text?.plainText?.trim() ? 36 : 20
  let cursor = -widths.reduce((sum, w) => sum + w, 0) / 2
  const parts: (Label | Path)[] = []
  cells.forEach((cell, index) => {
    const { marker, color } = cell
    const text = icons ? cell.text : textOnly(cell)
    const top = y + radius + gap / scale
    const offset = cursor + widths[index] / 2 + (marker && icons ? 9 : 0)
    if (marker && icons) {
      parts.push(
        ...markerPaths(item, marker, color, x + (cursor + 12) / scale, top, scale, overlay),
      )
    }
    cursor += widths[index]
    parts.push(
      buildLabel()
        .name("Skirmish status")
        .layer("ATTACHMENT")
        .plainText(text)
        .fontSize(14)
        .fontWeight(700)
        .padding(3)
        .lineHeight(1.1)
        .backgroundColor(color)
        .cornerRadius(4)
        .pointerHeight(0)
        .pointerWidth(0)
        .position({ x: x + offset / scale, y: top })
        .attachedTo(item.id)
        .disableAttachmentBehavior(["ROTATION", "SCALE", "COPY"])
        .locked(true)
        .disableHit(true)
        .metadata({ [overlay]: item.id + "/label/" + index })
        .build(),
    )
  })
  return parts
}

async function sync(
  items: Item[],
  dpi: number,
  zoom: number | undefined,
  active: () => boolean,
  icons: boolean,
) {
  const required = new Map<string, Label | Path>()
  for (const i of items) {
    if (!character(i) || !i.visible) continue
    let unit
    try {
      unit = read(i.metadata[key])
    } catch {
      continue // Leave unsupported versions alone.
    }
    if (unit)
      for (const label of labels(i, unit.state, dpi, zoom, icons))
        required.set(String(label.metadata[overlay]), label)
  }
  const local = OBR.scene.local
  const current = await local.getItems((i) => typeof i.metadata[overlay] === "string")
  if (!active()) return
  const remove: string[] = []
  const updates = new Map<string, Label | Path>()
  for (const item of current) {
    const k = String(item.metadata[overlay])
    const next = required.get(k)
    // Remove old labels and billboards without touching other extensions.
    if (!next || item.type !== next.type || next.attachedTo !== item.attachedTo) {
      remove.push(item.id)
      continue
    }
    required.delete(k)
    if (
      next.position.x !== item.position.x ||
      next.position.y !== item.position.y ||
      next.scale.x !== item.scale.x ||
      (isLabel(next) &&
        isLabel(item) &&
        (next.text.plainText !== item.text.plainText ||
          next.style.backgroundColor !== item.style.backgroundColor))
    )
      updates.set(item.id, next)
  }
  if (remove.length) await local.deleteItems(remove)
  if (active() && updates.size)
    await local.updateItems<Label | Path>([...updates.keys()], (drafts) => {
      for (const item of drafts) {
        const next = updates.get(item.id)!
        item.position = next.position
        if (isPath(next) && isPath(item)) item.scale = next.scale
        if (isLabel(next) && isLabel(item)) {
          if (item.text.plainText !== next.text.plainText) item.text = next.text
          if (item.style.backgroundColor !== next.style.backgroundColor) item.style = next.style
        }
      }
    })
  if (active() && required.size) await local.addItems([...required.values()])
}

let generation = 0
let unsubscribe = () => {}
async function scene(ready: boolean) {
  unsubscribe()
  const n = ++generation
  const active = () => n === generation
  if (!ready) return
  const dpi = await OBR.scene.grid.getDpi()
  if (!active()) return

  let tokens: Item[] | undefined
  let busy = false,
    dirty = false
  let zoom: number | undefined
  let timer: number | undefined
  let measuring = false
  let icons = true
  function schedule() {
    dirty = true
    if (!busy) void flush()
  }
  async function flush() {
    busy = true
    try {
      while (dirty && tokens && active()) {
        dirty = false
        try {
          await sync(tokens, dpi, zoom, active, icons)
        } catch (error) {
          if (!active()) return
          if (icons && zoom && tokens.length) {
            icons = false
            dirty = true
            console.warn("[Skirmish 0.5.0] Using text symbols for this scene", error)
          } else report(error, "Local token labels")
        }
      }
    } finally {
      busy = false
    }
  }

  // SDK 3.1 has no viewport change subscription. Only sample while needed,
  // and do not read/write the local scene if the camera scale is unchanged.
  async function measure() {
    if (!active() || !tokens?.length || measuring) return
    measuring = true
    try {
      const value = await OBR.viewport.getScale()
      if (!Number.isFinite(value) || value <= 0) throw Error("Invalid viewport scale")
      if (!active() || !tokens.length) return
      const changed = zoom !== value
      zoom = value
      if (changed) schedule()
      if (tokens.length) timer = window.setTimeout(measure, changed ? 40 : 100)
    } catch (error) {
      if (!active()) return
      console.warn("[Skirmish 0.5.0] Zoom unavailable. Using one text label.", error)
      zoom = undefined
      schedule()
      if (tokens.length) timer = window.setTimeout(measure, 5000)
    } finally {
      measuring = false
    }
  }
  const mirror = privateListener(active, report)
  function receive(items: Item[]) {
    if (!active()) return
    mirror(items)
    const hadTokens = !!tokens?.length
    tokens = items.filter((i) => character(i) && i.visible && i.metadata[key] !== undefined)
    if (!tokens.length) {
      clearTimeout(timer)
      zoom = undefined
    }
    if (tokens.length && !hadTokens) void measure()
    else schedule()
  }

  const offItems = OBR.scene.items.onChange(receive)
  unsubscribe = () => {
    clearTimeout(timer)
    offItems()
  }
  const initial = await OBR.scene.items.getItems()
  if (!tokens) receive(initial)
}

OBR.onReady(() => {
  listenForMoves(report)
  // UPDATE is evaluated by Owlbear for the actual selected token. The SDK
  // has no inverse permission filter, so players also have an explicit reader.
  const entries = [
    ["card", "Statblock", "card.svg"],
    ["controls", "Token Controls", "crest.svg"],
    ["read", "View Statblock", "view.svg"],
  ] as const
  for (const [view, label, icon] of entries) {
    void OBR.contextMenu
      .create({
        id: ns + "/" + (view === "card" ? "statblock" : view),
        icons: [
          {
            icon: url(icon),
            label,
            filter: {
              min: 1,
              max: 1,
              every: [
                { key: "type", value: "IMAGE" },
                { key: "layer", value: "CHARACTER" },
              ],
              ...(view === "read" ? { roles: ["PLAYER"] } : { permissions: ["UPDATE"] }),
            },
          },
        ],
        onClick: (ctx) => void open(ctx, view).catch(report),
      })
      .catch(report)
  }
  const off = OBR.scene.onReadyChange((ready) => void scene(ready).catch(report))
  void OBR.scene
    .isReady()
    .then((ready) => {
      if (!generation) return scene(ready)
    })
    .catch(report)
  window.addEventListener(
    "pagehide",
    () => {
      generation++
      unsubscribe()
      off()
    },
    { once: true },
  )
})
