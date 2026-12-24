import { Check, Link2, Pencil, Plus, Unlink, Users } from "lucide-preact"
import { ask } from "./dialog.ts"
import { Select } from "./loadout.tsx"
import { useWindowState } from "./move.tsx"
import { teamFee, type Fireteam, type TeamRoster } from "./fireteams.ts"

type Props = {
  teams: TeamRoster
  editable: boolean
  change: (teams: Fireteam[]) => void
  current: Fireteam[]
}

export function Fireteams({
  teams: t,
  editable,
  change,
  current,
  edit,
}: Props & { edit: (index: number) => void }) {
  const count = t.pairs.length + t.bonded.length
  const free = t.people.filter((m) => !m.loyal && !t.partners.has(m.id)).length
  if (!count && (!editable || (t.people.length < 2 && !t.cap))) return null
  return (
    <section class="fireteams" aria-label="Fireteams">
      <div class="ft-title">
        <strong>
          <Users /> Fireteams · {count}
        </strong>
        {editable && (
          <button disabled={free < 2} onClick={() => edit(-1)}>
            <Plus />
            Add fireteam
          </button>
        )}
      </div>
      {!!t.cap && (
        <div class="ft-quota">
          {t.regular} / {t.cap} regular{t.red && " · " + t.hounds + " / 2 Loyal Hound"}
        </div>
      )}
      {editable && free < 2 && (
        <div class="ft-quota">Two unpaired models needed to add a team.</div>
      )}
      {t.warnings.map((w) => (
        <p class="warning">{w}</p>
      ))}
      {t.pairs.map(({ a, b, source, fee, notes, number }, i) => (
        <div class="ft-row" key={number}>
          <div class="ft-meta">
            <b>
              {number} · {t.names[source]}
              {fee > 0 && " · +" + fee * 2 + " D"}
            </b>
            {editable && (
              <div>
                <button
                  title="Edit fireteam"
                  aria-label={"Edit fireteam " + number}
                  onClick={() => edit(i)}
                >
                  <Pencil />
                </button>
                <button
                  title="Disband fireteam"
                  aria-label={"Disband fireteam " + number}
                  onClick={async () => {
                    if (
                      await ask("Disband fireteam " + number + "? Both models stay in the roster.")
                    )
                      change(current.filter((_, index) => index !== i))
                  }}
                >
                  <Unlink />
                </button>
              </div>
            )}
          </div>
          <div class="ft-pair">
            <span>{a.title}</span>
            <Link2 />
            <span>{b.title}</span>
          </div>
          {notes.map((w) => (
            <p class="warning">{w}</p>
          ))}
        </div>
      ))}
      {t.bonded.map((m) => (
        <div class="ft-row" key={m.id}>
          <b>Loyal Beast · Permanent</b>
          <div class="ft-pair">
            <span>{m.title}</span>
            <Link2 />
            <span>Trench Companion</span>
          </div>
          <div class="ft-quota">Included in loadout</div>
        </div>
      ))}
    </section>
  )
}

export function FireteamEditor({
  teams: t,
  current,
  index,
  editable,
  change,
  cancel,
}: Props & { index: number; cancel: () => void }) {
  const old = current[index]
  const available = t.people.filter(
    (m) => m.id === old?.first || m.id === old?.second || (!m.loyal && !t.partners.has(m.id)),
  )
  const [team, set] = useWindowState<Fireteam>(
    "fireteam-selection",
    () =>
      old ?? {
        first: available[0]?.id ?? "",
        second: available.length === 2 ? available[1].id : "",
        source: t.sources[0],
      },
  )
  const { first, second, source } = team
  const choices = [
    ["", "Choose model"],
    ...available.map((m) => [
      m.id,
      m.title + (m.title.endsWith(" · " + m.unit) ? "" : " · " + m.unit),
    ]),
  ]
  const valid =
    first !== second && [first, second].every((id) => available.some((m) => m.id === id))
  const sources = t.sources.includes(source) ? t.sources : [...t.sources, source]
  const fee = teamFee(source)
  const hint: Record<Fireteam["source"], string> = {
    regular: "Choose two models. This uses one regular slot.",
    hound: "Additional team · one Trench Dog and one other model. Each pays 5 D.",
    sworn: "Additional team · pair a Mamluk Faris with an ELITE model at recruitment.",
    mind: "Pair a Homunculus with another model. Buy Enslaved Mind in its loadout.",
    plutocracy:
      "Choose the skill holder first, then a non-ELITE partner. Confirm the campaign skill at the table.",
    other: "Record an agreed exception without a regular slot or additional cost.",
  }
  function keep() {
    if (!valid || !editable) return
    change(old ? current.map((v, i) => (i === index ? team : v)) : [...current, team])
  }
  return (
    <div class="ft-editor">
      <div class="form-actions">
        <button onClick={cancel}>Cancel</button>
        <button class="primary" disabled={!valid || !editable} onClick={keep}>
          <Check />
          Keep fireteam
        </button>
      </div>
      <h2>{old ? "Edit fireteam " + (index + 1) : "New fireteam"}</h2>
      <div class="ft-choice">
        <Select
          label="Fireteam source"
          value={source}
          choices={sources.map((key) => [key, t.names[key]])}
          set={(v) => set({ ...team, source: v as Fireteam["source"] })}
        />
        <p>{hint[source]}</p>
        <Select
          label="First model"
          value={first}
          choices={choices}
          set={(v) => set({ ...team, first: v })}
        />
        <Select
          label="Second model"
          value={second}
          choices={choices}
          set={(v) => set({ ...team, second: v })}
        />
      </div>
      {!valid && (
        <p class="warning">
          Choose two different members. Existing pairs must be edited or disbanded first.
        </p>
      )}
      {valid && t.review(team).map((w) => <p class="warning">{w}</p>)}
      {valid && (
        <p class="lib-note">{fee ? "Roster +" + 2 * fee + " D " : "No additional team cost"}</p>
      )}
    </div>
  )
}

export function Partner({ teams: t, id }: { teams: TeamRoster; id: string }) {
  const m = t.byId.get(id)!
  const pair = t.partners.get(id)
  if (!pair && !m.companion) return null
  return (
    <div class="ft-partner">
      {pair && (
        <div>
          <Link2 /> <b>Fireteam {pair.number}</b> · {pair.partner}
          {pair.fee > 0 && " · +" + pair.fee + " D"}
        </div>
      )}
      {m.companion && (
        <div>
          {m.loyal && (
            <>
              <Link2 /> <b>Loyal Beast</b> ·{" "}
            </>
          )}
          Trench Companion · +1 Field Strength when selected
        </div>
      )}
      {(pair || m.loyal) && m.concentrated && <div>Concentrated Attack</div>}
    </div>
  )
}
