import OBR, { type Item } from "@owlbear-rodeo/sdk"
import { check, type Selection, type Published } from "./armoury.ts"
import { fetchBook } from "./catalog.ts"
import { ask } from "./dialog.ts"
import { key, read, type Unit } from "./model.ts"
import { character, updateToken } from "./owl.ts"
import { assignment, type Member, type Plan } from "./roster.ts"

import { current, localPlans, librarySlot } from "./sync.ts"
import type { Shared } from "./sync.ts"

export type DemoBridge = {
  id: string
  units: Unit[]
  update: (i: number, u: Unit) => void
  assign: (op: Selection) => Promise<void>
}
export function links(items: Item[]) {
  return items.filter(character).flatMap((item) => {
    try {
      const kit = (item.metadata[key] as Unit | undefined)?.profile?.kit
      const link = kit?.settings?.link
      return link && (!link.token || link.token === item.id)
        ? [{ ...link, token: item.id, ids: kit!.ids, template: kit!.settings.template }]
        : []
    } catch {
      return []
    }
  })
}
async function selected() {
  const ids = await OBR.player.getSelection()
  check(ids?.length === 1, "Select one character token on the map first.")
  return ids[0]
}
export async function place(
  book: Published,
  p: Plan,
  m: Member,
  shared: Shared | undefined,
  demo: DemoBridge | undefined,
  target: string | undefined,
  stopped: () => boolean,
) {
  const id = demo?.id ?? target ?? (await selected())
  const item = demo ? undefined : (await OBR.scene.items.getItems([id]))[0]
  check(demo || character(item), "Select a character token.")
  const old = demo ? demo.units[Number(id)] : read(item!.metadata[key])
  const op = assignment(book, p, m, old?.profile)
  const label =
    [item?.name, old?.profile.model || old?.profile.unit].filter(Boolean).join(" · ") || "selected token"
  const others = demo
    ? demo.units.filter((_, i) => String(i) !== id).map((u) => u.profile.kit?.settings.link)
    : links((await OBR.scene.items.getItems()).filter((t) => t.id !== id))
  const duplicate = others.some(
    (l) =>
      l?.band === p.id && l.member === m.id && (!l.scope || l.scope === (shared ? "scene" : "private")),
  )
  if (duplicate) delete op.settings!.link
  else
    op.settings!.link = {
      band: p.id,
      member: m.id,
      token: id,
      scope: shared ? "scene" : "private",
      ...(!shared ? { owner: demo ? "demo" : OBR.player.id } : {}),
    }
  if (
    !(await ask(
      (duplicate ? "Already assigned elsewhere. Create a separate, unlinked copy? " : "") +
        "Assign " +
        m.name +
        " to " +
        label +
        "? This replaces its profile and loadout. Battle state and token permissions stay unchanged.",
    ))
  )
    return false
  if (demo) await demo.assign(op)
  else {
    if (shared) await current(p.id, shared)
    else
      check(
        JSON.stringify(localPlans(librarySlot(OBR.player.id)).find((b) => b.id === p.id)) ===
          JSON.stringify(p),
        "Private warband changed. Reopen it.",
      )
    if (!target) check((await selected()) === id, "Selection changed. Try again.")
    const fresh = await fetchBook()
    check(!stopped() && (await OBR.player.getRole()) === "GM", "Only the GM may assign tokens.")
    await updateToken(id, op, true, fresh, stopped)
  }
  return true
}
