import OBR from "@owlbear-rodeo/sdk"
import { useLayoutEffect, useState } from "preact/hooks"
import type { ComponentChildren, JSX } from "preact"
import { GripVertical } from "lucide-preact"
import { moveKey, transferKey } from "./windows.ts"

const fields: Record<string, unknown> = {}
let restore: Record<string, unknown> = {}
export function restoreWindow() {
  const args = new URLSearchParams(location.search)
  const ticket = args.get("move")
  if (!ticket) return
  try {
    const key = transferKey(ticket)
    const data = JSON.parse(sessionStorage.getItem(key) ?? "null")
    sessionStorage.removeItem(key)
    if (
      !data ||
      data.user !== OBR.player.id ||
      data.room !== OBR.room.id ||
      data.view !== args.get("view") ||
      data.token !== args.get("token") ||
      Date.now() - data.at > 30000
    )
      return
    restore = data.fields

    const apply = () => {
      const panel = document.querySelector(".paper")
      if (!panel) return
      panel.querySelectorAll("details").forEach((el, i) => {
        if (!el.open && data.opened.includes(i)) el.open = true
      })
      panel.scrollTop = data.scroll
    }
    const observer = new MutationObserver(apply)
    observer.observe(document.body, { subtree: true, childList: true })
    const stop = () => observer.disconnect()
    for (const event of ["pointerdown", "wheel", "keydown", "touchstart"])
      window.addEventListener(event, stop, { once: true })
    setTimeout(stop, 1500)
  } catch {
    /* Storage may be disabled. */
  }
}

// Capture drafts only during a move. Never restore roles, scene data, or write grants.
export function useWindowState<T>(key: string, initial: T | (() => T)) {
  const pair = useState<T>(() => {
    if (Object.hasOwn(restore, key)) {
      const value = restore[key] as T
      delete restore[key]
      return value
    }
    return typeof initial === "function" ? (initial as () => T)() : initial
  })
  useLayoutEffect(() => {
    fields[key] = pair[0]
    return () => {
      delete fields[key]
    }
  }, [key, pair[0]])
  return pair
}
function move(dx: number, dy: number) {
  const args = new URLSearchParams(location.search)
  const ticket = crypto.randomUUID()
  const panel = document.querySelector(".paper")
  const request = {
    room: OBR.room.id,
    user: OBR.player.id,
    view: args.get("view"),
    token: args.get("token"),
    target: args.get("target"),
    compact: !!document.querySelector(".sheet.compact"),
    dx,
    dy,
  }
  try {
    const opened = Array.from(panel?.querySelectorAll("details") ?? []).flatMap((el, i) =>
      el.open ? [i] : [],
    )
    sessionStorage.setItem(
      transferKey(ticket),
      JSON.stringify({ ...request, at: Date.now(), fields, scroll: panel?.scrollTop, opened }),
    )
    sessionStorage.setItem(moveKey + ticket, JSON.stringify(request))
    sessionStorage.removeItem(moveKey + ticket)
    setTimeout(() => {
      if (sessionStorage.getItem(transferKey(ticket))) {
        sessionStorage.removeItem(transferKey(ticket))
        void OBR.notification.show(
          "Unable to move this window. Reload the extension background.",
          "ERROR",
        )
      }
    }, 3000)
  } catch {
    void OBR.notification.show(
      "Allow session storage to move this window without losing drafts.",
      "ERROR",
    )
  }
}
export function WindowTitle({
  children,
  busy = false,
}: {
  children: ComponentChildren
  busy?: boolean
}) {
  if (!OBR.isAvailable) return <span class="caption">{children}</span>
  function down(e: JSX.TargetedPointerEvent<HTMLButtonElement>) {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      busy ||
      document.querySelector(".editor[aria-busy=true],dialog[open]")
    )
      return
    const button = e.currentTarget,
      id = e.pointerId
    const startX = e.clientX,
      startY = e.clientY
    button.setPointerCapture(id)
    const end = () => {
      button.onpointerup = button.onpointermove = button.onlostpointercapture = null
      button.removeAttribute("data-delta")
    }
    button.onlostpointercapture = end
    button.onpointermove = (ev) => {
      const dx = Math.round(ev.clientX - startX),
        dy = Math.round(ev.clientY - startY)
      if (Math.hypot(dx, dy) > 5)
        button.dataset.delta = (dx > 0 ? "+" : "") + dx + " / " + (dy > 0 ? "+" : "") + dy + " px"
    }
    button.onpointerup = (ev) => {
      if (ev.pointerId !== id) return
      end()
      const dx = ev.clientX - startX,
        dy = ev.clientY - startY
      if (Math.hypot(dx, dy) > 5) move(dx, dy)
    }
  }
  return (
    <button
      class="caption move"
      aria-label="Move window"
      title="Drag and release to move · Arrow keys"
      disabled={busy}
      onPointerDown={down}
      onKeyDown={(e) => {
        if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return
        e.preventDefault()
        if (!e.repeat && !document.querySelector(".editor[aria-busy=true]"))
          move(
            e.key === "ArrowLeft" ? -120 : e.key === "ArrowRight" ? 120 : 0,
            e.key === "ArrowUp" ? -90 : e.key === "ArrowDown" ? 90 : 0,
          )
      }}
    >
      <GripVertical />
      <span>{children}</span>
    </button>
  )
}
