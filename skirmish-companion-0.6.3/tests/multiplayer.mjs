import { rollKeys, history } from "../src/dice.ts"
import assert from "node:assert/strict"
import { ns, key } from "../src/model.ts"
import { createPlan, assignment } from "../src/roster.ts"
import { battleKey, newForce, emptyBattle } from "../src/battle.ts"
import { applyOperation } from "../src/armoury.ts"
import { eventEntries, publicKey } from "../src/requests.ts"
import { catalog } from "./catalog.mjs"

// Four isolated browser profiles, one simulated scene. Only exchange SDK messages.
export async function multiplayer(browser, origin) {
  const plan = {
    ...createPlan("warband", "test"),
    name: "Daybreak",
    members: ["Brother Kern", "Sister Abigail"].map((name, i) => ({
      name,
      id: "m" + i,
      template: "guard",
      items: ["blade"],
      fielded: true,
    })),
    fireteams: [{ first: "m0", second: "m1", source: "other" }],
  }
  const book = { catalog, revision: "r" }
  const data = {
    [battleKey]: {
      ...emptyBattle(),
      revision: "one",
      session: "session",
      epoch: "turn",
      forces: [newForce(plan)],
    },
    [ns + "/armoury"]: book,
    [ns + "/band-" + plan.id]: { plan, owner: "Alex", revision: "r" },
  }
  const items = plan.members.map((m, i) => {
    const op = assignment(book, plan, m)
    Object.assign(op.settings.link, { token: m.id, scope: "scene" })
    const u = applyOperation(undefined, op, true, book)
    u.state.blood = i + 1
    if (!i)
      u.profile.abilities.push({
        Name: "Cinder",
        Goetic: "Spell · 2 Sin",
        Description: "Test spell.",
      })
    return {
      id: m.id,
      name: m.name,
      visible: true,
      layer: "CHARACTER",
      type: "IMAGE",
      metadata: { [key]: u },
    }
  })
  const users = ["GM", "Alex", "Blair", "Chris"].map((id) => ({
    id,
    name: id,
    role: id === "GM" ? "GM" : "PLAYER",
    metadata: {},
  }))
  const clients = new Map(),
    errors = []
  const url =
    origin +
    "index.html?view=battle&obrref=" +
    encodeURIComponent(btoa(new URL(origin).origin + " mock"))
  async function notify(event, body) {
    await Promise.all(
      [...clients.values()].map((page) =>
        page.evaluate(([event, body]) => window.emit?.(event, body), [event, body]),
      ),
    )
  }
  let partial = false
  async function join(user, ctx) {
    const page = await (ctx ?? (await browser.newContext())).newPage()
    page.setDefaultTimeout(5800)
    await page.setViewportSize({ width: 320, height: 680 })
    page.on("pageerror", (e) => errors.push(String(e)))
    await page.exposeFunction("sdk", async (id, d) => {
      const party = () => users.filter((p) => clients.has(p.id))
      if (id === "OBR_PLAYER_SET_METADATA") {
        Object.assign(user.metadata, d.update)
        await notify("PARTY_EVENT_CHANGE", { players: party() })
      }
      if (id === "OBR_SCENE_SET_METADATA") {
        Object.assign(data, d.update)
        await notify("SCENE_METADATA_EVENT_CHANGE", { metadata: data })
      }
      if (id === "OBR_SCENE_ITEMS_UPDATE_ITEMS") {
        if (user.id === "Chris") throw Error("Denied")
        for (const patch of partial ? d.updates.slice(0, 1) : d.updates)
          Object.assign(
            items.find((i) => i.id === patch.id),
            patch,
          )
        await notify("SCENE_ITEMS_EVENT_CHANGE", { items })
      }
      return {
        name: user.name,
        ready: true,
        role: user.role,
        players: party(),
        metadata: id === "OBR_PLAYER_GET_METADATA" ? user.metadata : data,
        items: d.ids ? items.filter((i) => d.ids.includes(i.id)) : items,
      }
    })
    await page.goto(url)
    clients.set(user.id, page)
    await page.evaluate((userId) => {
      window.emit = (id, data) => window.postMessage({ id: "OBR_" + id, data }, location.origin)
      addEventListener("message", async (e) => {
        const { id, nonce, data } = e.data
        if (!nonce) return
        try {
          window.postMessage(
            { id: id + "_RESPONSE" + nonce, data: await sdk(id, data) },
            location.origin,
          )
        } catch {
          window.postMessage(
            { id: id + "_ERROR" + nonce, data: { message: "Denied" } },
            location.origin,
          )
        }
      })
      emit("READY", { ref: "test", userId })
    }, user.id)
    await btn(page, "New request").waitFor()
    return page
  }
  const btn = (p, name) => p.getByRole("button", { name, exact: true }).first()
  const click = (p, name) => btn(p, name).click()
  const inbox = (p) => p.locator(".inbox")
  const see = (p, s) => p.getByText(s, { exact: true }).first().waitFor()
  const hidden = async (p, s) => assert.ok(!(await inbox(p).innerText()).includes(s))
  const message = "Can Kern see Abigail in cover?"
  try {
    const [gm, a, b, c] = await Promise.all(users.map((u) => join(u)))
    assert.ok(users.every((u) => u.metadata[publicKey]))
    const quick = a.locator(".quick").first()
    await quick.locator("summary").click()
    await click(a, "Gain Sin")
    await a.locator('[title="Sin"]').first().waitFor()
    await click(a, "Enable Infection")
    await click(a, "Gain Infection")
    await a.locator('[title="Infection"]').first().filter({ hasText: "1" }).waitFor()
    await a.getByLabel("Model condition").first().selectOption("Out of Action")
    await see(gm, "Out · 1 · Brother Kern")
    await a.getByLabel("Model condition").first().selectOption("Standing")
    await gm.locator(".overview summary").first().click()
    await click(gm, "Increase initiative")
    await a.locator(".overview summary").first().filter({ hasText: "Initiative 3" }).waitFor()
    await click(gm, "Clear adjustments")
    await a.locator(".overview summary").first().filter({ hasText: "Initiative 2" }).waitFor()
    assert.equal(await btn(a, "Reset participants (2)").count(), 0)
    await click(c, "Start both")
    await c.getByRole("alert").waitFor()
    await click(a, "Start both")
    await btn(gm, "Finish both").waitFor()
    assert.ok(items.every((i) => !i.metadata[key].state.activated))
    await click(a, "Spread Infection +1")
    await see(gm, "Infection growth recorded")
    await a.getByLabel(/Cinder/).click()
    await gm.waitForFunction(() => document.querySelector(".quick input[type=checkbox]")?.checked)
    await click(a, "Spend Sin")
    await a.locator('[title="Sin"]').first().waitFor({ state: "detached" })
    assert.ok(await gm.getByLabel(/Cinder/).isChecked())
    assert.equal(items[0].metadata[key].state.infection, 2)
    if (process.env.CAPTURE_DIR) {
      await a.setViewportSize({ width: 490, height: 1100 })
      await a.evaluate(() => (document.querySelector(".paper").scrollTop = 0))
      await a.screenshot({ path: process.env.CAPTURE_DIR + "/skirmish-field-0.5.0.png" })
      await a.setViewportSize({ width: 320, height: 680 })
    }
    await click(a, "Finish both")
    await click(a, "Cancel")
    assert.ok(items.every((i) => !i.metadata[key].state.activated))
    await click(a, "Finish both")
    await click(a, "Confirm")
    await see(gm, "2 / 2 activated")
    assert.deepEqual(
      items.map((i) => i.metadata[key].state.blood),
      [1, 2],
    )
    await click(a, "Undo activated")
    await see(gm, "1 / 2 activated")
    await click(a, "Command")
    await click(a, "End command")
    await btn(a, "Start solo").waitFor()
    assert.equal(items[0].metadata[key].state.activated, false)
    await click(a, "Start solo")
    await click(a, "Finish")
    await see(gm, "2 / 2 activated")
    await click(gm, "Reset activated (2)")
    await click(gm, "Confirm")
    await see(a, "0 / 2 activated")
    partial = true
    await click(a, "Start both")
    await a.getByText(/Update incomplete/).waitFor()
    assert.equal(await btn(a, "Finish both").count(), 0)
    partial = false
    await click(a, "Cancel")
    await click(a, "Start both")
    await btn(gm, "Finish both").waitFor()
    await quick.locator("summary").click()
    await a.locator(".dice summary").first().click()
    await gm.locator(".dice summary").first().click()
    await click(a, "Bloodbath")
    await a.getByLabel("± Dice").fill("-2")
    await a.getByLabel("Sum modifier").fill("-1.5")
    await click(a, "Roll 5D6")
    await gm.locator(".faces").waitFor()
    assert.equal(await gm.locator(".faces del").count(), 2)
    assert.equal(await gm.locator(".faces b").count(), 3)
    assert.equal(history(data, "session")[0].roll.modifier, -1.5)
    assert.ok(await a.evaluate(() => document.querySelector(".paper").scrollWidth <= innerWidth))
    if (process.env.CAPTURE_DIR) {
      await a.setViewportSize({ width: 375, height: 860 })
      await a.evaluate(() => (document.querySelector(".paper").scrollTop = 0))
      await a.screenshot({ path: process.env.CAPTURE_DIR + "/skirmish-dice-0.5.0.png" })
      await a.setViewportSize({ width: 320, height: 680 })
    }
    await Promise.all([click(a, "Roll 5D6"), click(gm, "Roll 2D6")])
    await see(gm, "Earlier rolls · 2")
    assert.equal(rollKeys(data).length, 3)
    await click(a, "New request")
    await a.locator(".compose label").filter({ hasText: "Blair" }).click()
    const ctx = b.context()
    clients.delete("Blair")
    await b.close()
    await notify("PARTY_EVENT_CHANGE", { players: users.filter((u) => u.id !== "Blair") })
    await a.getByLabel("Attacker").selectOption({ index: 1 })
    await a.getByLabel("Target").selectOption({ index: 2 })
    await a.getByLabel("Question").fill(message)
    await click(a, "Send request")
    await see(gm, message)
    await hidden(c, message)
    assert.equal(eventEntries(data).length, 1)
    assert.ok(!JSON.stringify(data).includes(message))
    await click(gm, "Next turn")
    await click(gm, "Confirm")
    await see(a, "Turn 2")
    const back = await join(users[2], ctx)
    await see(back, "Your response · 1")
    await see(back, message)
    await back.locator(".dice summary").first().click()
    await see(back, "Earlier rolls · 2")
    await back.getByText("Earlier rolls · 2").click()
    await back.locator(".past .result").nth(1).waitFor()
    assert.equal(await btn(back, "Resolve").count(), 0)
    assert.ok(await back.evaluate(() => document.querySelector(".paper").scrollWidth <= innerWidth))
    await click(back, "Agree")
    await see(a, "Answered")
    await click(gm, "Resolve")
    await see(back, "Requests · 0")
    await click(a, "New request")
    for (const name of ["Blair", "GM"])
      await a.locator(".compose label").filter({ hasText: name }).click()
    await a.getByLabel("Question").fill("Spend Blessing?")
    await click(a, "Send request")
    await see(back, "Spend Blessing?")
    await click(back, "Reply")
    await back.locator("dialog input").fill("Two please")
    await Promise.all([click(back, "Confirm"), click(gm, "Disagree")])
    await see(a, "Answered")
    assert.match(await inbox(a).innerText(), /Two please/)
    await click(a, "Resolve")
    await see(gm, "Requests · 0")
    await gm.locator(".battle-log summary").click()
    await gm.getByText("Two please", { exact: true }).waitFor()
    assert.equal(eventEntries(data).length, 7)
    assert.ok(
      !/Two please|Spend Blessing|Blair|Agree|Disagree/.test(JSON.stringify(eventEntries(data))),
    )
    assert.match(await inbox(c).innerText(), /Battle log · 0/)
    assert.ok(items.every((i) => !i.metadata[key].state.activated))
    await click(gm, "Reset participants (2)")
    await click(gm, "Cancel")
    assert.equal(items[0].metadata[key].state.infection, 2)
    await click(gm, "Reset participants (2)")
    await click(gm, "Confirm")
    await gm.locator('[title="Infection"]').first().filter({ hasText: "0" }).waitFor()
    assert.ok(items.every((i) => i.metadata[key].state.blood === 0))
    assert.ok(items.every((i) => i.metadata[key].profile.kit.settings.link.token === i.id))
    assert.equal(rollKeys(data).length, 3)
    users[3].role = "GM"
    await c.evaluate(() => emit("PLAYER_EVENT_CHANGE", { player: { role: "GM", id: "Chris" } }))
    await c.getByText(/keys or role changed/).waitFor()
    await click(gm, "End battle")
    await click(gm, "Cancel")
    assert.equal(eventEntries(data).length, 7)
    await click(gm, "End battle")
    await click(gm, "Confirm")
    await btn(gm, "Add warband").waitFor()
    assert.equal(eventEntries(data).length, 0)
    assert.equal(data[battleKey], null)
    assert.equal(rollKeys(data).length, 0)
    await gm.locator(".dice summary").first().click()
    await click(gm, "Roll 2D6")
    await gm.locator(".faces").waitFor()
    assert.equal(rollKeys(data).length, 0)
    assert.deepEqual(errors, [])
    console.log(
      "Simulated GM + 3 players passed: native denials, partial writes, fireteam, command, offline return, private log, simultaneous answers and end.",
    )
  } catch (e) {
    for (const [id, p] of clients)
      console.error(id, (await p.locator("body").innerText()).slice(0, 460))
    console.error(errors)
    throw e
  } finally {
    await Promise.all([...clients.values()].map((p) => p.context().close()))
  }
}
