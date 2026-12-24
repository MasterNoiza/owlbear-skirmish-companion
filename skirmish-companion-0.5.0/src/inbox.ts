import OBR, { type Player } from "@owlbear-rodeo/sdk"
import { get, update, createStore } from "idb-keyval"
import { useEffect, useState } from "preact/hooks"
import { battleKey, readBattle } from "./battle.ts"
import { check } from "./loadout-schema.ts"
import {
  identity,
  publicKey,
  eventEntries,
  openEvent,
  seal,
  timeline,
  type Contact,
  type Directory,
  type Keys,
  type LogEvent,
  type Question,
  type Response,
} from "./requests.ts"

// Only take public keys from live player records, never from writable scene data.
// Pin the first observed identity and role for this battle, including offline clients.
const store = createStore("skirmish-inbox-v1", "accounts")
type Account = { me: Keys; people: Contact[] }
const same = (a: Contact, b: Contact) =>
  a.gm === b.gm && a.keys.sign === b.keys.sign && a.keys.box === b.keys.box
const changed =
  "A player’s keys or role changed. Return to the original browser and role, or start a new battle."
async function connect(session: string) {
  const id = OBR.player.id,
    room = OBR.room.id
  check(
    id && room && window.isSecureContext,
    "Use HTTPS or localhost with persistent browser storage.",
  )
  const slot = [room, id, session]
  if (!(await get(slot, store))) {
    const me = await identity({ room, id, session })
    await update<Account>(slot, (prior) => prior ?? { me, people: [] }, store)
  }
  const { me } = (await get<Account>(slot, store))!
  const [name, role, metadata] = await Promise.all([
    OBR.player.getName(),
    OBR.player.getRole(),
    OBR.player.getMetadata(),
  ])
  const self: Contact = { id, name, gm: role === "GM", keys: me.announcement }
  const announced = metadata?.[publicKey] as Keys["announcement"] | undefined
  if (announced?.session === session) check(same(self, { ...self, keys: announced }), changed)
  else await OBR.player.setMetadata({ [publicKey]: me.announcement })
  async function refresh(party: Player[]) {
    const contacts = [self]
    for (const p of party) {
      const keys = p.metadata?.[publicKey] as Keys["announcement"] | undefined
      if (
        p.id === id ||
        keys?.session !== session ||
        typeof keys.box !== "string" ||
        typeof keys.sign !== "string"
      )
        continue
      contacts.push({ id: p.id, name: p.name, gm: p.role === "GM", keys })
    }
    await update<Account>(
      slot,
      (account) => {
        check(account, "Private keys unavailable.")
        const people = new Map(account.people.map((p) => [p.id, p]))
        for (const p of party) {
          const prior = people.get(p.id)
          if (prior) check(prior.gm === (p.role === "GM"), changed)
        }
        for (const c of contacts) {
          const prior = people.get(c.id)
          check(!prior || same(prior, c), changed)
          people.set(c.id, c)
        }
        return { me, people: [...people.values()] }
      },
      store,
    )
    return (await get<Account>(slot, store))!
  }
  return refresh
}
const problem = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "Private requests unavailable. Check storage and Owlbear permissions."
export function useDirectory(session: string) {
  const [dir, set] = useState<Directory>()
  const [error, fail] = useState("")
  useEffect(() => {
    let stopped = false,
      seq = 0
    function reject(e: unknown) {
      if (!stopped) {
        set(undefined)
        fail(problem(e))
      }
    }
    const ready = connect(session)
    async function load() {
      const n = ++seq
      try {
        const refresh = await ready
        const d = await refresh(await OBR.party.getPlayers())
        if (!stopped && seq === n) {
          set((old) => (old && JSON.stringify(old.people) === JSON.stringify(d.people) ? old : d))
          fail("")
        }
      } catch (e) {
        if (n === seq) reject(e)
      }
    }
    const off = OBR.party.onChange(() => void load())
    void load()
    return () => {
      stopped = true
      off()
    }
  }, [session])
  return { dir, error }
}

// Decrypted entries only live in the open window. No plaintext in drafts,
// browser storage, logs, broadcasts or the shared battle record.
export function reader(d: Directory) {
  const cache = new Map<string, { raw: string; event: Promise<LogEvent | undefined> }>()
  return async (data: Record<string, unknown>) => {
    const entries = eventEntries(data)
    const keep = new Set(entries.map(([k]) => k))
    for (const k of cache.keys()) if (!keep.has(k)) cache.delete(k)
    const events = await Promise.all(
      entries.map(([k, v]) => {
        const raw = JSON.stringify(v)
        const prev = cache.get(k)
        if (prev?.raw === raw) return prev.event
        const event = openEvent(d, k, v)
        cache.set(k, { raw, event })
        return event
      }),
    )
    return timeline(
      events.filter((e): e is LogEvent => !!e),
      d.me.id,
    )
  }
}
export async function post(
  d: Directory,
  read: ReturnType<typeof reader>,
  body: Question | Response,
  active: () => boolean,
) {
  const data = await OBR.scene.getMetadata()
  const b = readBattle(data[battleKey])
  const stale = "Battle or request changed. Review the current scene."
  check(active() && b.session === d.me.session, stale)
  const parent = body.kind === "ask" ? undefined : (await read(data)).threads.get(body.thread)
  const { key, value } = await seal(d, b.turn, body, parent)
  const [latest, role] = await Promise.all([OBR.scene.getMetadata(), OBR.player.getRole()])
  check((role === "GM") === d.people.find((p) => p.id === d.me.id)?.gm, changed)
  const current = readBattle(latest[battleKey])
  check(active() && current.session === b.session && current.revision === b.revision, stale)
  if (body.kind !== "ask") {
    const t = (await read(latest)).threads.get(body.thread)
    check(
      t && !t.resolved && (body.kind === "resolve" || !t.answers.some((a) => a.author === d.me.id)),
      stale,
    )
  }
  check(active(), stale)
  // Each event has a separate random key so simultaneous replies merge at the host.
  await OBR.scene.setMetadata({ [key]: value })
  const after = await OBR.scene.getMetadata()
  if (readBattle(after[battleKey]).session !== b.session) {
    if (after[key] && (await openEvent(d, key, after[key])))
      await OBR.scene.setMetadata({ [key]: null })
    throw Error(stale)
  }
  check(await openEvent(d, key, after[key]), "Message not confirmed. Check scene write access.")
}
