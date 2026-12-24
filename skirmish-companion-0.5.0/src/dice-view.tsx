import OBR from "@owlbear-rodeo/sdk"
import { useState, useRef, useEffect, useMemo } from "preact/hooks"
import { Dices } from "lucide-preact"
import { battleKey, readBattle, type Battle } from "./battle.ts"
import { check } from "./loadout-schema.ts"
import { presets, throwDice, history, rollKey, score, type Roll, type Preset } from "./dice.ts"

function Result({ r }: { r: Roll }) {
  const { total, kept } = score(r, r.dice)
  return (
    <article class="result">
      <small>
        {r.name} · {r.session ? "Turn " + r.turn : "Local"} ·{" "}
        {new Date(r.at).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}
      </small>
      <div>
        <b>{r.preset}</b> · {r.dice.length}D6 · Keep {r.bonus < 0 ? "lowest" : "highest"}{" "}
        {kept.length}
      </div>
      <div class="faces">
        {r.dice.map((n, i) => (kept.includes(i) ? <b>{n}</b> : <del title="Discarded">{n}</del>))}
        {r.modifier !== 0 && (
          <span>
            {r.modifier > 0 ? "+" : ""}
            {r.modifier}
          </span>
        )}
        <strong>= {+total.toFixed(8)}</strong>
      </div>
    </article>
  )
}
export function Dice({ battle, data }: { battle: Battle; data: Record<string, unknown> }) {
  const [preset, pick] = useState<Preset>("Success")
  const [bonus, adjust] = useState("0"),
    [modifier, modify] = useState("0")
  const [busy, work] = useState(false),
    [error, fail] = useState("")
  const [local, keep] = useState<Roll[]>([])
  const active = useRef(true)
  useEffect(
    () => () => {
      active.current = false
    },
    [],
  )
  const session = battle.session
  const rolls = useMemo(
    () => (session ? history(data, session).map((x) => x.roll) : local),
    [data, session, local],
  )
  const [expanded, expand] = useState(false)
  async function roll() {
    if (busy) return
    work(true)
    fail("")
    if (session) keep([])
    let result: Roll | undefined
    try {
      const pool = { preset, bonus: Number(bonus), modifier: Number(modifier) }
      check(bonus.trim() && modifier.trim(), "Enter both modifiers, including zero.")
      const name = await OBR.player.getName()
      if (session)
        check(
          readBattle((await OBR.scene.getMetadata())[battleKey]).revision === battle.revision,
          "Battle changed. Review the current turn.",
        )
      check(active.current, "Battle closed.")
      result = {
        ...pool,
        name,
        session: session ?? "",
        turn: battle.turn,
        dice: throwDice(pool),
        at: Date.now(),
      }
      if (!session) {
        keep([result, ...local].slice(0, 20))
        return
      }
      const key = rollKey()
      await OBR.scene.setMetadata({ [key]: result })
      const after = await OBR.scene.getMetadata()
      if (readBattle(after[battleKey]).session !== session) {
        if (after[key]) await OBR.scene.setMetadata({ [key]: null })
        throw Error("Battle closed.")
      }
      check(after[key], "Check scene permissions.")
    } catch (e) {
      fail(
        result
          ? "Could not confirm shared roll. Check history before rolling again."
          : e instanceof Error
            ? e.message
            : "Cannot access scene.",
      )
      if (result) keep([result])
    } finally {
      work(false)
    }
  }
  return (
    <details class="tool dice">
      <summary>
        <Dices /> Dice roller{session ? " · Shared" : " · Local"}{" "}
        {rolls.length ? "(" + rolls.length + ")" : ""}
      </summary>
      <p>
        {session
          ? "Everyone in the scene can see rolls until End battle."
          : "Private practice rolls. Start or enable a battle to share."}
      </p>
      <fieldset disabled={busy}>
        <div class="battle-phases">
          {(Object.keys(presets) as Preset[]).map((k) => (
            <button aria-pressed={preset === k} onClick={() => pick(k)}>
              {k}
            </button>
          ))}
        </div>
        <div class="battle-sides">
          <label>
            ± Dice
            <input
              type="number"
              min="-30"
              max="30"
              value={bonus}
              onInput={(e) => adjust(e.currentTarget.value)}
            />
          </label>
          <label>
            Sum modifier
            <input
              type="number"
              step="any"
              value={modifier}
              onInput={(e) => modify(e.currentTarget.value)}
            />
          </label>
        </div>
        <div class="battle-line">
          <span>
            Keep {Number(bonus) < 0 ? "lowest" : "highest"} {presets[preset]}
          </span>
          <button class="primary" onClick={roll}>
            Roll{" "}
            {Number.isInteger(+bonus) && Math.abs(+bonus) <= 30
              ? presets[preset] + Math.abs(+bonus)
              : "?"}
            D6
          </button>
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {error && session && local[0] && <Result r={local[0]} />}
      <div aria-live="polite">{rolls[0] && <Result r={rolls[0]} />}</div>
      {rolls.length > 1 && (
        <details onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>Earlier rolls · {rolls.length - 1}</summary>
          <div class="past">{expanded && rolls.slice(1).map((r) => <Result r={r} />)}</div>
        </details>
      )}
    </details>
  )
}
