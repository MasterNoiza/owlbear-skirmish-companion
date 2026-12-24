import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { LockKeyhole, Send, History } from "lucide-preact"
import { post, reader, useDirectory } from "./inbox.ts"
import {
  canResolve,
  status,
  timeline,
  type Directory,
  type LogEvent,
  type Response,
  type Question,
} from "./requests.ts"
import { Select } from "./loadout.tsx"
import { ask } from "./dialog.ts"

type Props = { session: string; data: Record<string, unknown>; models: string[] }
export function Requests(props: Props) {
  const { dir, error } = useDirectory(props.session)
  if (!dir) return <p class="lib-note">{error || "Connecting private requests…"}</p>
  return <Inbox {...props} dir={dir} />
}

function Inbox({ dir, data, models }: Props & { dir: Directory }) {
  const me = dir.me.id
  const read = useMemo(() => reader(dir), [dir])
  const [feed, show] = useState(() => timeline([], me))
  const [compose, writing] = useState(false)
  const [to, choose] = useState<string[]>([])
  const [text, write] = useState("")
  const [attacker, from] = useState("")
  const [target, at] = useState("")
  const [busy, working] = useState(false)
  const [problem, fail] = useState("")
  const mounted = useRef(true)
  useEffect(
    () => () => {
      mounted.current = false
    },
    [],
  )
  useEffect(() => {
    let active = true
    void read(data).then((result) => {
      if (active) show(result)
    })
    return () => {
      active = false
    }
  }, [data, read])
  const people = dir.people.filter((p) => p.id !== me)
  const gms = dir.people.filter((p) => p.gm).map((p) => p.id)
  const name = (id: string) => dir.people.find((p) => p.id === id)?.name ?? "Unknown"
  const stamp = (e: LogEvent) =>
    "Turn " +
    e.turn +
    " · " +
    new Date(e.at).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" }) +
    " · " +
    name(e.author)
  const open = [...feed.threads.values()].filter((t) => !t.resolved)
  const count = open.filter((t) => status(t, me) === "Your response").length
  function clear() {
    writing(false)
    choose([])
    write("")
    from("")
    at("")
    fail("")
  }
  async function send(body: Question | Response) {
    if (busy) return
    working(true)
    fail("")
    try {
      await post(dir, read, body, () => mounted.current)
      if (body.kind === "ask") clear()
    } catch (e) {
      fail(
        e instanceof Error
          ? e.message
          : "Cannot confirm delivery. Check scene permissions and the log.",
      )
    } finally {
      working(false)
    }
  }
  const options = [["", "Optional"], ...models.map((n) => [n, n])]
  return (
    <fieldset class="inbox" disabled={busy}>
      <div class="battle-line">
        <h3>
          <LockKeyhole />
          Requests · {open.length}
        </h3>
        <button onClick={() => (compose ? clear() : writing(true))}>
          {compose ? "Cancel" : "New request"}
        </button>
      </div>
      {count > 0 && <b class="response-count">Your response · {count}</b>}
      {problem && <p role="alert">{problem}</p>}
      {compose && (
        <div class="compose">
          <p>
            Only you, selected recipients and the GM can read this thread. Use the same browser
            profile to return.
          </p>
          {(!people.length || !gms.length) && (
            <p class="warning">
              Open Battle Manager together once with your GM and recipients to exchange keys.
            </p>
          )}
          {people.map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={to.includes(p.id)}
                onChange={() =>
                  choose(to.includes(p.id) ? to.filter((x) => x !== p.id) : [...to, p.id])
                }
              />
              {p.name}
              {p.gm ? " · GM" : ""} <small>{p.id.slice(-6)}</small>
            </label>
          ))}
          <div class="battle-sides">
            <Select label="Attacker" value={attacker} choices={options} set={from} />
            <Select label="Target" value={target} choices={options} set={at} />
          </div>
          <textarea
            rows={3}
            maxLength={1500}
            aria-label="Question"
            placeholder="Ask about cover, markers or another decision…"
            value={text}
            onInput={(e) => write(e.currentTarget.value)}
          />
          <button
            class="primary"
            disabled={!text.trim() || !to.length || !gms.length}
            onClick={() => send({ kind: "ask", to, gms, attacker, target, text: text.trim() })}
          >
            <Send />
            Send request
          </button>
        </div>
      )}
      {open
        .sort(
          (a, b) =>
            Number(status(b, me) === "Your response") - Number(status(a, me) === "Your response"),
        )
        .map((t) => {
          const q = t.request,
            s = status(t, me)
          return (
            <article class="request" key={q.id}>
              <strong>{s}</strong>
              <div>
                {stamp(q)} → {q.to.map(name).join(", ")}
              </div>
              {(q.attacker || q.target) && (
                <div>
                  {[q.attacker && "From " + q.attacker, q.target && "Target " + q.target]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
              <p>{q.text}</p>
              {q.to.map((id) => {
                const a = t.answers.find((e) => e.author === id)
                return (
                  <div>
                    <b>{name(id)}</b> · {a?.kind === "answer" ? a.text : "Pending"}
                  </div>
                )
              })}
              {s === "Your response" && (
                <div class="replies">
                  {["Agree", "Disagree", "Reply"].map((label) => (
                    <button
                      onClick={async () => {
                        const reply =
                          label === "Reply" ? await ask("Reply to " + name(q.author), "") : label
                        if (reply?.trim())
                          void send({ kind: "answer", thread: q.id, text: reply.trim() })
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {canResolve(q, me) && (
                <button
                  onClick={async () => {
                    if (
                      s === "Answered" ||
                      (await ask("Resolve this request before all replies arrive?"))
                    )
                      void send({ kind: "resolve", thread: q.id })
                  }}
                >
                  Resolve
                </button>
              )}
            </article>
          )
        })}
      <details class="battle-log">
        <summary>
          <History /> Battle log · {feed.log.length}
        </summary>
        {feed.log.map((e) => {
          const q = e.kind === "ask" ? e : feed.threads.get(e.thread)!.request
          return (
            <article key={e.id}>
              <small>{stamp(e)}</small>
              <div>
                {name(q.author)} → {q.to.map(name).join(", ")} ·{" "}
                {[q.attacker, q.target].filter(Boolean).join(" → ")}
              </div>
              <p>{q.text}</p>
              {e.kind !== "ask" && <b>{e.kind === "resolve" ? "Resolved" : e.text}</b>}
            </article>
          )
        })}
        {!feed.log.length && (
          <p>Your requests, replies and resolutions appear here until End battle.</p>
        )}
      </details>
    </fieldset>
  )
}
