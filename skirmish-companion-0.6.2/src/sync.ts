import OBR, { isImage, type Item } from "@owlbear-rodeo/sdk"
import { check, type Published } from "./armoury.ts"
import { catalogKey, bookFrom } from "./catalog.ts"
import { key, ns, read, type Unit } from "./model.ts"
import type { Link } from "./loadout-schema.ts"
import { isActiveWarband, parsePlan, type Plan } from "./roster.ts"
import { changedMembers, equip, matchesSource, replaceChoices, sameIds } from "./linked.ts"

export type Shared = { owner: string; revision: string; plan: Plan }
const prefix = ns + "/band-"
const conflict = "Warband changed elsewhere. Return to the library and reopen it."
export const canEdit = (entry: Shared, gm: boolean, user: string) => gm || entry.owner === user
export const librarySlot = (user: string) => ns + "/library/v1/" + user
export function localPlans(slot: string): Plan[] {
  const data = JSON.parse(localStorage.getItem(slot) ?? "[]")
  check(Array.isArray(data), "Cannot read the local library.")
  const plans = data.map(parsePlan)
  check(new Set(plans.map((p) => p.id)).size === plans.length, "Duplicate IDs in local library.")
  return plans
}
export function changeLocal(slot: string, old: Plan | undefined, next?: Plan) {
  const plans = localPlans(slot)
  const id = old?.id ?? next?.id
  check(JSON.stringify(plans.find((v) => v.id === id)) === JSON.stringify(old), conflict)
  const result = plans.filter((v) => v.id !== id)
  if (next) result.unshift(parsePlan(next))
  localStorage.setItem(slot, JSON.stringify(result))
  return result
}
function entry(data: unknown, id: string): Shared | undefined {
  if (data == null) return
  const { owner, revision, plan } = data as Shared
  const p = parsePlan(plan)
  check(
    typeof owner === "string" &&
      owner &&
      typeof revision === "string" &&
      revision &&
      p.id === id &&
      isActiveWarband(p),
    "Invalid scene warband.",
  )
  return { owner, revision, plan: p }
}
export function scenePlans(metadata: Record<string, unknown>) {
  const plans: Shared[] = []
  for (const [k, v] of Object.entries(metadata))
    if (k.startsWith(prefix)) {
      const record = entry(v, k.slice(prefix.length))
      if (record) plans.push(record)
    }
  return plans
}
function assertCurrent(metadata: Record<string, unknown>, id: string, old?: Shared) {
  const previous = entry(metadata[prefix + id], id)
  check(previous?.revision === old?.revision && previous?.owner === old?.owner, conflict)
}
export async function current(id: string, old: Shared) {
  const [ready, data] = await Promise.all([OBR.scene.isReady(), OBR.scene.getMetadata()])
  check(ready, "Open a scene first.")
  assertCurrent(data, id, old)
}
function checkBook(data: Record<string, unknown>, book: Published) {
  check(
    (data[catalogKey] as Published)?.revision === book.revision,
    "Armoury changed. Review and retry.",
  )
}
async function writeScene(id: string, old?: Shared, next?: Plan) {
  const record = next
    ? { owner: old?.owner ?? OBR.player.id, plan: next, revision: crypto.randomUUID() }
    : undefined
  await OBR.scene.setMetadata({ [prefix + id]: record ?? null })
  const metadata = await OBR.scene.getMetadata()
  check(
    entry(metadata[prefix + id], id)?.revision === record?.revision,
    "Could not confirm sharing. Check scene permissions or export a JSON file.",
  )
  return scenePlans(metadata)
}
export async function changeScene(
  book: Published,
  old: Shared | undefined,
  next?: Plan,
  stopped = () => false,
) {
  const id = next?.id ?? old!.plan.id
  const [ready, data, role] = await Promise.all([
    OBR.scene.isReady(),
    OBR.scene.getMetadata(),
    OBR.player.getRole(),
  ])
  check(!stopped() && ready, "Open a scene first.")
  assertCurrent(data, id, old)
  check(!old || canEdit(old, role === "GM", OBR.player.id), "Only the publisher and GM can edit.")
  if (next) {
    checkBook(data, book)
    check(isActiveWarband(next), "Only warbands can be shared.")
    if (old && (await pushLoadouts(book, old.plan, next, true, stopped, { role, data }))) {
      try {
        await current(id, old)
        check(!stopped(), "Scene changed.")
        return await writeScene(id, old, next)
      } catch {
        throw Error(
          "Linked tokens updated, but the warband save could not be confirmed. Review both versions before retrying.",
        )
      }
    }
  }
  return writeScene(id, old, next)
}

function bound(item: Item, plan: Plan, shared: boolean, gm: boolean, hasScene: boolean) {
  if (!isImage(item) || item.layer !== "CHARACTER" || (!item.visible && !gm)) return
  const link = (item.metadata[key] as Unit | undefined)?.profile?.kit?.settings?.link
  if (link?.band === plan.id && matchesSource(link, item.id, shared, OBR.player.id, hasScene))
    return link
}

// One SDK batch per edited group. Fresh token values are read inside the SDK callback.
export async function pushLoadouts(
  book: Published,
  old: Plan,
  next: Plan,
  shared: boolean,
  stopped: () => boolean,
  context?: { role: string; data: Record<string, unknown> },
) {
  if (!isActiveWarband(old)) return false
  const changes = changedMembers(old, next)
  if (!changes.size) return false
  const [items, role, data] = await Promise.all([
    OBR.scene.items.getItems(),
    context?.role ?? OBR.player.getRole(),
    context?.data ?? OBR.scene.getMetadata(),
  ])
  const gm = role === "GM",
    hasScene = !!data[prefix + old.id]
  if (!shared && !gm) return false
  const affected = new Map<string, string>()
  const members = new Set<string>()
  for (const item of items) {
    const link = bound(item, old, shared, gm, hasScene)
    if (!link || !changes.has(link.member)) continue
    check(
      !members.has(link.member),
      "Several older tokens reference this member. Assign one primary token first.",
    )
    members.add(link.member)
    affected.set(item.id, link.member)
  }
  if (!affected.size) return false
  checkBook(data, book)
  const ids = [...affected.keys()]
  const expected = new Map<string, string>()
  await OBR.scene.items.updateItems(ids, (drafts) => {
    check(!stopped() && drafts.length === ids.length, "Scene or token changed. Retry.")
    for (const item of drafts) {
      const member = affected.get(item.id)!
      check(
        bound(item, old, shared, gm, hasScene)?.member === member,
        "Token assignment changed. Reopen this warband.",
      )
      const change = changes.get(member)!
      const u = read(item.metadata[key])!
      const result = equip(u, change.old, change.next, book)
      if (u !== result) item.metadata[key] = result
      expected.set(item.id, JSON.stringify(result.profile))
    }
  })
  const saved = await OBR.scene.items.getItems(ids)
  check(
    saved.length === ids.length &&
      saved.every((i) => JSON.stringify(read(i.metadata[key])?.profile) === expected.get(i.id)),
    "Could not confirm all linked loadouts. Check token permissions and review both versions.",
  )
  return true
}

export function mirrorPrivate(user: string, unit: Unit, book: Published, previous?: string[]) {
  const link = unit.profile.kit?.settings.link
  if (!link) return
  const slot = librarySlot(user)
  const plan = localPlans(slot).find((p) => p.id === link.band)
  if (!plan) return
  const current = plan.members.find((m) => m.id === link.member)
  if (!previous && current && link.remotePrevious && link.remoteBase) {
    check(
      sameIds(current.items, link.remotePrevious) ||
        sameIds(current.items, link.remoteBase) ||
        sameIds(current.items, unit.profile.kit!.ids),
      "Local and remote loadouts both changed. Review the linked member in Warbands.",
    )
  }
  const next = replaceChoices(plan, unit, book, previous)
  if (plan !== next) changeLocal(slot, plan, next)
}

// A confirmed native token write may mirror only its selected IDs into its own row.
// Never copy identity, prices, overrides, or marker state into the warband.
export async function mirrorToken(item: Item, previous: string[], book: Published) {
  const unit = read(item.metadata[key])!
  const kit = unit.profile.kit,
    link = kit?.settings.link
  if (!link || !kit || (link.token && link.token !== item.id) || sameIds(kit.ids, previous)) return
  if (link.scope === "private" && link.owner !== OBR.player.id) return
  const data = await OBR.scene.getMetadata()
  checkBook(data, book)
  const shared = entry(data[prefix + link.band], link.band)
  if (matchesSource(link, item.id, false, OBR.player.id, !!shared)) {
    if (link.scope || (await OBR.player.getRole()) === "GM")
      mirrorPrivate(OBR.player.id, unit, book, previous)
    return
  }
  if (!shared) return
  check(item.visible, "Hidden token. Its equipment was not published.")
  const plan = replaceChoices(shared.plan, unit, book, previous)
  if (plan !== shared.plan) await writeScene(plan.id, shared, parsePlan(plan))
}

export function markRemote(unit: Unit, id: string, previous: string[]) {
  const kit = unit.profile.kit,
    link = kit?.settings.link
  if (!link || !kit || (link.token && link.token !== id) || sameIds(previous, kit.ids)) return
  if (!link.scope || (link.scope === "private" && link.owner !== OBR.player.id)) {
    kit.settings = {
      ...kit.settings,
      link: {
        ...link,
        token: id,
        remoteEdit: crypto.randomUUID(),
        remotePrevious: previous.slice(),
        remoteBase: link.remoteBase ?? previous.slice(),
      },
    }
  }
}

// A different player cannot write the GM's browser storage. The GM's background
// frame consumes that change from the actual token, including on a later join.
export function privateListener(
  active: () => boolean,
  report: (error: unknown, operation: string) => void,
) {
  const seen = new Map<string, string>()
  let pending = Promise.resolve()
  return (items: Item[]) => {
    const incoming = items.flatMap((item) => {
      const link: Link | undefined = (item.metadata[key] as Unit | undefined)?.profile?.kit?.settings
        ?.link
      if (
        !link?.remoteEdit ||
        link.scope === "scene" ||
        (link.owner && link.owner !== OBR.player.id) ||
        link.token !== item.id ||
        seen.get(item.id) === link.remoteEdit ||
        !isImage(item) ||
        item.layer !== "CHARACTER"
      )
        return []
      seen.set(item.id, link.remoteEdit)
      return [{ id: item.id, link }]
    })
    if (!incoming.length) return
    pending = pending
      .then(async () => {
        if (!active() || (await OBR.player.getRole()) !== "GM") return
        const fresh = incoming.filter(
          ({ link, id }) => localStorage.getItem(ns + "/received/" + id) !== link.remoteEdit,
        )
        if (!fresh.length) return
        const [tokens, data] = await Promise.all([
          OBR.scene.items.getItems(fresh.map((t) => t.id)),
          OBR.scene.getMetadata(),
        ])
        const book = await bookFrom(data)
        if (!active()) return
        for (const item of tokens) {
          const u = read(item.metadata[key]),
            link = u?.profile.kit?.settings.link
          if (
            !u ||
            !link?.remoteEdit ||
            !fresh.some((t) => t.id === item.id && t.link.remoteEdit === link.remoteEdit)
          )
            continue
          if (!matchesSource(link, item.id, false, OBR.player.id, !!data[prefix + link.band])) continue
          if (u.profile.kit?.revision !== book.revision) continue
          mirrorPrivate(OBR.player.id, u, book)
          localStorage.setItem(ns + "/received/" + item.id, link.remoteEdit)
        }
      })
      .catch((e) => report(e, "Private loadout sync"))
  }
}
