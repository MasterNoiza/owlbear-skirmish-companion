import { applyOperation, check, type Published } from "./armoury.ts"
import type { Link } from "./loadout-schema.ts"
import type { Unit } from "./model.ts"
import { isActiveWarband, recruit, type Member, type Plan } from "./roster.ts"

export function sameIds(a: string[], b: string[]) {
  return a.length === b.length && a.every((id, i) => id === b[i])
}
export function matchesSource(
  link: Link | undefined,
  token: string,
  shared: boolean,
  user: string,
  hasScene: boolean,
) {
  if (!link || (link.token && link.token !== token)) return false
  if (!link.scope) return hasScene === shared
  return shared ? link.scope === "scene" : link.scope === "private" && link.owner === user
}
export function changedMembers(before: Plan, after: Plan) {
  const prior = new Map(before.members.map((m) => [m.id, m]))
  const changes = new Map<string, { old: Member; next: Member }>()
  for (const next of after.members) {
    const old = prior.get(next.id)
    if (old && (old.template !== next.template || !sameIds(old.items, next.items)))
      changes.set(next.id, { old, next })
  }
  return changes
}

// Always reconstruct using the current token's trusted settings, including GM overrides.
export function equip(unit: Unit, old: Member, next: Member, book: Published) {
  const kit = unit.profile.kit
  check(
    kit && kit.settings.template === next.template && old.template === next.template,
    next.name + " · Unit type changed. Ask the GM to assign the new profile explicitly.",
  )
  if (sameIds(kit.ids, next.items)) return unit
  check(
    sameIds(kit.ids, old.items),
    next.name + " · Token loadout differs. Review the token before saving.",
  )
  const updated = applyOperation(
    unit,
    { revision: book.revision, select: next.items, previous: unit.profile },
    false,
    book,
  )
  const link = kit.settings.link
  if (link?.remoteEdit) {
    const clean = { ...link }
    delete clean.remoteEdit
    delete clean.remoteBase
    delete clean.remotePrevious
    updated.profile.kit!.settings = { ...kit.settings, link: clean }
  }
  return updated
}
export function replaceChoices(plan: Plan, unit: Unit, book: Published, previous?: string[]) {
  const kit = unit.profile.kit
  const link = kit?.settings.link
  if (!kit || !link || plan.id !== link.band || !isActiveWarband(plan)) return plan
  const m = plan.members.find((m) => m.id === link.member)
  if (!m) return plan
  check(m.template === kit.settings.template, "The linked unit type differs. GM review required.")
  if (sameIds(m.items, kit.ids)) return plan
  check(
    !previous || sameIds(m.items, previous),
    "Warband loadout changed elsewhere. Review both versions.",
  )
  const next = { ...m, items: kit.ids.slice() }
  recruit(book, plan, next)
  return { ...plan, members: plan.members.map((row) => (row === m ? next : row)) }
}
