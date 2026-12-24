import OBR from "@owlbear-rodeo/sdk"
import { ns } from "./model.ts"

type Point = { left: number; top: number }
type Kind = "battle" | "library" | "manager" | "sheet"
const positionKey = (kind: Kind) => ns + "/position/" + kind
export const moveKey = ns + "/move/"
export const transferKey = (id: string) => ns + "/transfer/" + id
export const kindFor = (view: string): Kind =>
  view === "battle" || view === "library" || view === "manager" ? view : "sheet"

// Do not query or close a nonexistent iframe on every open. Only ask Owlbear
// to check a prior instance if this tab may still have one.
export function registerOpen(view: string) {
  const key = ns + "/" + view + "/active"
  const instance = crypto.randomUUID()
  try {
    sessionStorage.setItem(key, instance)
    window.addEventListener(
      "pagehide",
      () => {
        if (sessionStorage.getItem(key) === instance) sessionStorage.removeItem(key)
      },
      { once: true },
    )
  } catch {
    /* Fall back to the SDK check. */
  }
}
export async function isOpen(id: string) {
  try {
    if (!sessionStorage.getItem(id + "/active")) return false
  } catch {
    /* Storage unavailable. */
  }
  return !!(await OBR.popover.getWidth(id).catch(() => undefined))
}
export async function viewport() {
  const [width, height] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()])
  return { width, height }
}
export function sizeFor({ width, height }: PointSize, compact: boolean) {
  return {
    width: Math.min(width - 20, compact ? 365 : 525),
    height: Math.min(height - 24, compact ? 485 : 720),
  }
}
type PointSize = { width: number; height: number }
export function position(kind: Kind, screen: PointSize, size: PointSize, requested?: Point) {
  let point = requested
  if (!point)
    try {
      point = JSON.parse(sessionStorage.getItem(positionKey(kind)) ?? "null")
    } catch {
      /* Optional preference. */
    }
  const x = kind === "sheet" ? screen.width - size.width - 10 : (screen.width - size.width) / 2
  return {
    left: Math.round(
      Math.max(
        8,
        Math.min(screen.width - size.width - 8, Number.isFinite(point?.left) ? point!.left : x),
      ),
    ),
    top: Math.round(
      Math.max(
        8,
        Math.min(screen.height - size.height - 8, Number.isFinite(point?.top) ? point!.top : 12),
      ),
    ),
  }
}
export async function openWindow(url: URL, screen: PointSize, compact: boolean, requested?: Point) {
  const kind = kindFor(url.searchParams.get("view") ?? "")
  const size = sizeFor(screen, compact)
  const anchorPosition = position(kind, screen, size, requested)
  await OBR.popover.open({
    id: ns + "/" + kind,
    url: url.href,
    ...size,
    disableClickAway: true,
    anchorReference: "POSITION",
    anchorPosition,
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    marginThreshold: 8,
  })
  if (requested) sessionStorage.setItem(positionKey(kind), JSON.stringify(anchorPosition))
}

// Only frames in this tab, from this extension origin, share sessionStorage.
// The persistent background frame must do the reopen after the old iframe is gone.
export function listenForMoves(report: (error: unknown, operation: string) => void) {
  window.addEventListener("storage", (event) => {
    if (!event.key?.startsWith(moveKey) || !event.newValue || event.storageArea !== sessionStorage)
      return
    const ticket = event.key.slice(moveKey.length)
    const request = JSON.parse(event.newValue)
    if (
      request.room !== OBR.room.id ||
      request.user !== OBR.player.id ||
      !sessionStorage.getItem(transferKey(ticket))
    )
      return
    const { view, token, target, compact, dx, dy } = request
    if (
      !["battle", "library", "manager", "card", "controls", "read"].includes(view) ||
      !Number.isFinite(dx) ||
      !Number.isFinite(dy)
    )
      return
    const kind = kindFor(view)
    const url = new URL("index.html", location.href)
    if (kind === "sheet" && token) url.searchParams.set("token", token)
    url.searchParams.set("view", view)
    if (target && kind === "library") url.searchParams.set("target", target)
    url.searchParams.set("move", ticket)
    const move = async () => {
      const screen = await viewport()
      const before = position(kind, screen, sizeFor(screen, compact))
      const after = position(kind, screen, sizeFor(screen, compact), {
        left: before.left + dx,
        top: before.top + dy,
      })
      await OBR.popover.close(ns + "/" + kind)
      try {
        await openWindow(url, screen, compact, after)
      } catch (error) {
        // Keep the draft recoverable if the host rejects repositioning.
        if (!(await OBR.popover.getWidth(ns + "/" + kind).catch(() => undefined)))
          await openWindow(url, screen, compact, before)
        throw error
      }
    }
    void move().catch((e) => report(e, "Move window"))
  })
}
