import { mirrorToken, markRemote } from "./sync.ts"
import OBR, { isImage, type Item, type Image } from "@owlbear-rodeo/sdk"
import { applyOperation, type Operation, type Published } from "./armoury.ts"
import { fetchBook } from "./catalog.ts"
import { key, ns, read, type Unit } from "./model.ts"

export const windowId = ns + "/sheet"
export function character(item?: Item): item is Image {
  return !!item && isImage(item) && item.layer === "CHARACTER"
}
export function accessible(item: Item | undefined, gm: boolean): item is Image {
  return character(item) && (item.visible || gm)
}
export async function dimensions(compact: boolean) {
  const [w, h] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()])
  return { width: Math.min(w - 20, compact ? 365 : 525), height: Math.min(h - 24, compact ? 485 : 720) }
}

export interface Session {
  id: string
  name: string
  unit?: Unit
  gm: boolean
  writable: boolean
  save: (op: Operation) => Promise<void>
  close: () => void
}

export function watch(
  id: string,
  updateMenu: boolean,
  display: (session: Session) => void,
  fail: (msg: string) => void,
) {
  let gm: boolean | undefined,
    writable = false,
    stopped = false,
    revision = 0
  const stop = () => {
    if (stopped) return
    stopped = true
    listeners.forEach((off) => off())
  }
  const close = () => {
    stop()
    fail("Window closed.")
    void OBR.popover.close(windowId)
  }
  function show(item?: Item) {
    if (stopped) return
    if (!accessible(item, !!gm)) return close()
    try {
      display({ id, gm: !!gm, name: item.name, unit: read(item.metadata[key]), writable, save, close })
    } catch (e) {
      fail(String(e))
    }
  }
  async function refresh() {
    const n = ++revision
    const [item] = await OBR.scene.items.getItems([id])
    if (n === revision) show(item)
  }
  // Serialize clicks within this sheet. Fetch current metadata inside the SDK update.
  let pending = Promise.resolve()
  function save(op: Operation) {
    const request = pending.then(async () => {
      const [book, role] = await Promise.all([
        "select" in op ? fetchBook() : undefined,
        OBR.player.getRole(),
      ])
      if (stopped || !writable || (role === "GM") !== gm)
        throw Error("Editing unavailable. Reopen the token menu.")
      const saved = await updateToken(id, op, !!gm, book, () => stopped)
      if (!accessible(saved, !!gm)) return close()
      show(saved)
      if (book && "select" in op && op.previous?.kit?.settings.link) {
        try {
          await mirrorToken(saved, op.previous.kit.ids, book)
        } catch (e) {
          await OBR.notification.show(
            "Token saved. Warband sync failed. " +
              (e instanceof Error ? e.message : "Check scene permissions."),
            "WARNING",
          )
        }
      }
    })
    pending = request.catch(() => {})
    return request.catch((e: unknown) => {
      // SDK errors can be structured objects instead of Error instances.
      if (e instanceof Error || typeof e === "string") throw e
      const message = e && typeof e === "object" && "message" in e && e.message
      throw Error(
        typeof message === "string"
          ? message
          : "Could not save. Check token permissions and reopen the card.",
      )
    })
  }

  const listeners = [
    OBR.scene.onReadyChange((ready) => {
      if (!ready) close()
    }),
    OBR.room.onPermissionsChange(close),
    OBR.player.onChange((player) => {
      if (gm !== undefined && (player.role === "GM") !== gm) close()
    }),
  ]
  window.addEventListener("pagehide", stop, { once: true })
  async function start() {
    gm = (await OBR.player.getRole()) === "GM"
    // A room-wide CHARACTER_UPDATE lookup cannot decide per-token access.
    // Both editing routes come from a native UPDATE filter. The host applies
    // the actual write, which is read back before the editor reports success.
    writable = gm || updateMenu
    if (stopped) return
    listeners.push(
      OBR.scene.items.onChange((items) => {
        revision++
        show(items.find((i) => i.id === id))
      }),
    )
    await refresh()
  }
  void start().catch((e) => fail(String(e)))
}

export async function updateToken(
  id: string,
  op: Operation,
  gm: boolean,
  book: Published | undefined,
  stopped: () => boolean,
) {
  let expected: string | undefined
  await OBR.scene.items.updateItems([id], (items) => {
    const item = items[0]
    if (stopped() || !accessible(item, gm)) throw Error("Token unavailable.")
    const next = applyOperation(read(item.metadata[key]), op, gm, book)
    if ("select" in op && op.previous?.kit?.settings.link) markRemote(next, id, op.previous.kit.ids)
    // SDK draft proxies expire when the update callback returns.
    expected = JSON.stringify(next)
    item.metadata[key] = next
  })
  const [saved] = await OBR.scene.items.getItems([id])
  if (!expected || !accessible(saved, gm) || JSON.stringify(saved.metadata[key]) !== expected)
    throw Error("Update could not be confirmed. Check permissions and current values.")
  return saved
}
