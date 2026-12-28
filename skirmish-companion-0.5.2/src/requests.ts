import {
  CompactSign,
  compactVerify,
  decodeProtectedHeader,
  GeneralEncrypt,
  generalDecrypt,
  generateKeyPair,
  exportSPKI,
  importSPKI,
  type GeneralJWE,
} from "jose"
import { ns } from "./model.ts"
import { check } from "./loadout-schema.ts"

const alg = "ECDH-ES+A256KW",
  enc = "A256GCM",
  sig = "ES256"
const encode = new TextEncoder()
const decode = new TextDecoder()
export const publicKey = ns + "/inbox"
const prefix = ns + "/event-"
export const eventKey = (id: string) => prefix + id
export function eventEntries(metadata: Record<string, unknown>) {
  return Object.entries(metadata).filter(([k, v]) => k.startsWith(prefix) && v != null)
}
export function purge(metadata: Record<string, unknown>) {
  return Object.fromEntries(eventEntries(metadata).map(([k]) => [k, null]))
}
export type Identity = { room: string; session: string; id: string }
export async function identity(info: Identity) {
  const [sign, box] = await Promise.all([generateKeyPair(sig), generateKeyPair(alg)])
  return {
    ...info,
    sign: sign.privateKey,
    box: box.privateKey,
    announcement: {
      session: info.session,
      sign: await exportSPKI(sign.publicKey),
      box: await exportSPKI(box.publicKey),
    },
  }
}
export type Keys = Awaited<ReturnType<typeof identity>>
export type Contact = { id: string; name: string; gm: boolean; keys: Keys["announcement"] }
export type Directory = { me: Keys; people: Contact[] }
export type Question = {
  kind: "ask"
  to: string[]
  gms: string[]
  text: string
  attacker: string
  target: string
}
export type Response =
  | { kind: "answer"; thread: string; text: string }
  | { kind: "resolve"; thread: string }
type Stamp = { room: string; session: string; author: string; at: number; turn: number; id: string }
export type Request = Question & Stamp
export type LogEvent = (Question | Response) & Stamp
export type Thread = { request: Request; answers: LogEvent[]; resolved?: LogEvent }
export const audience = (q: Request) => [...new Set([q.author, ...q.to, ...q.gms])]
export function canResolve(q: Request, id: string) {
  return id === q.author || q.gms.includes(id)
}
const validText = (x: unknown) => typeof x === "string" && x.length <= 1500 && !!x.trim()
function valid(e: LogEvent, people: Contact[]) {
  const known = (id: string) => people.some((p) => p.id === id)
  if (
    !known(e.author) ||
    !validText(e.id) ||
    !Number.isSafeInteger(e.turn) ||
    e.turn < 1 ||
    !Number.isSafeInteger(e.at) ||
    Math.abs(e.at) > 8.64e15
  )
    return false
  if (e.kind === "ask")
    return (
      validText(e.text) &&
      typeof e.attacker === "string" &&
      typeof e.target === "string" &&
      Array.isArray(e.to) &&
      !!e.to.length &&
      new Set(e.to).size === e.to.length &&
      e.to.every((id) => id !== e.author && known(id)) &&
      Array.isArray(e.gms) &&
      !!e.gms.length &&
      e.gms.every((id) => people.some((p) => p.id === id && p.gm)) &&
      people.every((p) => !p.gm || e.gms.includes(p.id))
    )
  return validText(e.thread) && (e.kind === "resolve" || (e.kind === "answer" && validText(e.text)))
}
export function timeline(events: LogEvent[], viewer: string) {
  const sorted = [...events].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  const threads = new Map<string, Thread>()
  const log = new Set<LogEvent>()
  for (const e of sorted)
    if (e.kind === "ask" && audience(e).includes(viewer)) {
      threads.set(e.id, { request: e, answers: [] })
      log.add(e)
    }
  for (const e of sorted) {
    if (e.kind === "ask") continue
    const t = threads.get(e.thread)
    if (!t) continue
    // Clocks can differ. Keep concurrent valid replies even if a resolution sorts first.
    if (e.kind === "resolve" && !t.resolved && canResolve(t.request, e.author)) t.resolved = e
    else if (
      e.kind === "answer" &&
      t.request.to.includes(e.author) &&
      !t.answers.some((a) => a.author === e.author)
    )
      t.answers.push(e)
    else continue
    log.add(e)
  }
  return { threads, log: sorted.filter((e) => log.has(e)) }
}
export function status(t: Thread, id: string) {
  if (t.resolved) return "Resolved"
  const missing = t.request.to.filter((v) => !t.answers.some((a) => a.author === v))
  return missing.includes(id) ? "Your response" : missing.length ? "Waiting for reply" : "Answered"
}

export async function seal(d: Directory, turn: number, body: Question | Response, parent?: Thread) {
  const { me, people } = d
  const e: LogEvent = {
    ...body,
    turn,
    author: me.id,
    session: me.session,
    room: me.room,
    at: Date.now(),
    id: crypto.randomUUID(),
  }
  check(valid(e, people), "Check recipients, GM and message (up to 1,500 characters).")
  const q = e.kind === "ask" ? e : parent?.request
  check(
    q &&
      (e.kind === "ask" ||
        (!parent?.resolved &&
          e.thread === q.id &&
          q.session === me.session &&
          q.room === me.room &&
          (e.kind === "answer"
            ? q.to.includes(me.id) && !parent?.answers.some((a) => a.author === me.id)
            : canResolve(q, me.id)))),
    "This request is no longer available for that action.",
  )
  // Sign inside the envelope. Neither the author nor the recipient IDs are public headers.
  const signed = await new CompactSign(encode.encode(JSON.stringify(e)))
    .setProtectedHeader({ alg: sig, kid: me.id })
    .sign(me.sign)
  const envelope = new GeneralEncrypt(encode.encode(signed)).setProtectedHeader({ enc })
  for (const id of audience(q)) {
    const peer = people.find((p) => p.id === id)
    check(peer, "Reconnect with all participants first.")
    envelope.addRecipient(await importSPKI(peer.keys.box, alg)).setUnprotectedHeader({ alg })
  }
  return { key: eventKey(e.id), value: await envelope.encrypt() }
}
export async function openEvent(
  d: Directory,
  k: string,
  value: unknown,
): Promise<LogEvent | undefined> {
  try {
    const { plaintext } = await generalDecrypt(value as GeneralJWE, d.me.box, {
      keyManagementAlgorithms: [alg],
      contentEncryptionAlgorithms: [enc],
    })
    const signed = decode.decode(plaintext)
    const { kid } = decodeProtectedHeader(signed)
    const peer = d.people.find((p) => p.id === kid)
    if (!peer) return
    const { payload } = await compactVerify(signed, await importSPKI(peer.keys.sign, sig), {
      algorithms: [sig],
    })
    const e = JSON.parse(decode.decode(payload)) as LogEvent
    if (
      e.author === kid &&
      e.room === d.me.room &&
      e.session === d.me.session &&
      eventKey(e.id) === k &&
      valid(e, d.people)
    )
      return e
  } catch {
    /* Unaddressed, malformed or unverifiable entries have no visible preview or count. */
  }
}
