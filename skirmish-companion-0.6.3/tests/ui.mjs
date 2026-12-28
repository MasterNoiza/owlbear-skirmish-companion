import { catalog } from "./catalog.mjs"
import { chromium } from "playwright"
import { preview } from "vite"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { blank, key } from "../src/model.ts"

const server = await preview({ preview: { host: "127.0.0.1", port: 4188 } })
const origin = server.resolvedUrls.local[0]
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
})
const page = await browser.newPage()
const errors = []
page.on("pageerror", (error) => errors.push(String(error)))
page.setDefaultTimeout(4500)
const button = (name) => page.getByRole("button", { name, exact: true })
const click = (name) => button(name).click()
const text = (selector) => page.locator(selector).textContent()
const field = (name) => page.getByLabel(name, { exact: true })
const fits = async () =>
  assert.equal(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll(".paper")].every((e) => e.scrollWidth <= e.clientWidth),
    ),
    true,
  )

async function demo() {
  await page.goto(origin)
  const baseValues = await page.locator(".stats b").allTextContents()
  const effects = page.locator(".down-effects")
  assert.equal(await effects.count(), 0)
  await field("Condition").selectOption("Down")
  await page.locator(".status + .down-effects + .profile .stats").waitFor()
  assert.match(await effects.innerText(), /−1 DICE/)
  await effects.locator("summary").click()
  assert.match(await effects.innerText(), /3 Blood Markers/)
  assert.deepEqual(await page.locator(".stats b").allTextContents(), baseValues)
  assert.equal(await button("Activated").getAttribute("aria-pressed"), "false")
  await field("Condition").selectOption("Standing")
  assert.equal(await effects.count(), 0)
  assert.equal(await page.locator(".weapon .item-keywords svg").count(), 2)
  assert.equal(await page.locator(".weapons + .armor + .equipment").count(), 1)
  await click("Add blood")
  assert.equal(await text(".infection b"), "0")
  assert.equal(await page.locator(".badges [aria-label=infection]").count(), 0)
  await click("Add infection")
  for (const marker of ["blood", "blessing", "infection"]) {
    const icon = page.locator(".badges svg[aria-label=" + marker + "]")
    assert.equal(
      await icon.innerHTML(),
      await page.locator("." + marker + " small svg").innerHTML(),
    )
    assert.equal((await icon.locator("..").textContent()).trim(), marker === "blood" ? "3" : "1")
  }
  await click("Remove infection")
  assert.equal(await page.locator(".badges [aria-label=infection]").count(), 0)
  await click("Add infection")
  await click("Disable infection tracking")
  await click("Enable")
  await click("Activated")
  await field("Condition").selectOption("Out of Action")
  await field("Elevation").fill("-1,75")
  await field("Elevation").press("Enter")
  await click("Edit")
  await field("Model name").fill("Test model")
  await field("Model height").fill("1.75″")
  await click("Mobile")
  assert.equal(await field("Model name").inputValue(), "Test model")
  await click("Add armor")
  const newArmor = page.locator(".editor .armor .item").last()
  await newArmor.getByLabel("Name *", { exact: true }).fill("Trial armor")
  await newArmor.getByLabel("Injury modifier").fill("−2")
  await newArmor.getByLabel("Keywords").fill("Metal")
  await click("Move to Armor")
  await click("Add weapon")
  await page.getByLabel("Name *", { exact: true }).nth(2).fill("Extra weapon")
  await click("Save profile")
  await page.reload()
  assert.equal(await text("h2"), "Test model")
  assert.equal(await text('.stats [title="Model height"] b'), "1.75″")
  assert.equal(await text(".infection b"), "1")
  assert.equal(await text(".blood b"), "3")
  assert.equal(await field("Elevation").inputValue(), "-1.75")
  assert.match(await text(".badges"), /−1.75″$/)
  assert.equal(await field("Condition").inputValue(), "Out of Action")
  assert.equal(await button("Activated").getAttribute("aria-pressed"), "true")
  assert.equal(await button("Mobile").getAttribute("aria-pressed"), "true")
  assert.equal(await page.locator(".weapon").count(), 3)
  assert.equal(await effects.count(), 0)
  assert.equal(await page.locator(".armor-piece").count(), 3)
  assert.equal(await page.locator(".armor-piece .item-keywords svg").count(), 2)
  assert.equal(await page.locator(".weapon .item-keywords").count(), 2)
  assert.match(await text(".armor"), /Trial armor/)
  assert.match(await text(".armor"), /Brass filter/)
  assert.equal(await page.locator(".equipment article").count(), 0)
  assert.equal(await text('.stats [title="Armour"] b'), "−1")
  await field("Condition").selectOption("Down")
  await effects.locator("summary").click()
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await fits()
  }
  await click("Close")
  await click("Statblock")
  await click("02 Ivo Thorne")
  assert.equal(await text(".blood b"), "0")
  console.log("Demo passed: responsive layout, edits, markers, persistence, independent tokens")
}

// The published SDK runs in Chromium. This local message fixture only simulates the host.
async function host(path, role = "PLAYER", assigned = true, metadata = {}, userId = "user") {
  const ref = encodeURIComponent(btoa(new URL(origin).origin + " mock"))
  await page.goto(origin + path + "obrref=" + ref)
  await page.evaluate(
    ({ key, role, unit, metadata, userId }) => {
      if (unit && !unit.profile.kit) {
        delete unit.profile.modelHeight
        delete unit.profile.armor
      }
      const token = {
        id: "a",
        type: "IMAGE",
        layer: "CHARACTER",
        name: "Test",
        createdUserId: "other",
        visible: true,
        scale: { x: 1, y: 1 },
        rotation: 0,
        position: { x: 100, y: 100 },
        grid: { dpi: 100, offset: { x: 50, y: 50 } },
        image: { width: 100, height: 100 },
        metadata: { external: "keep", ...(unit ? { [key]: unit } : {}) },
      }
      const host = (window.host = {
        metadata,
        items: [token],
        local: [],
        menus: [],
        updates: 0,
        closed: false,
        zoom: 1,
        measurements: 0,
      })
      window.emit = (id, data) => window.postMessage({ id: "OBR_" + id, data }, location.origin)
      window.addEventListener("message", (e) => {
        const { id, nonce, data } = e.data
        if (!nonce) return
        if (id === "OBR_SCENE_ITEMS_UPDATE_ITEMS" && host.deny) {
          window.postMessage(
            { id: id + "_ERROR" + nonce, data: { message: "Permission denied" } },
            location.origin,
          )
          return
        }
        if (id === "OBR_VIEWPORT_GET_SCALE") host.measurements++
        if (
          id === "OBR_SCENE_LOCAL_ADD_ITEMS" &&
          data.items.some((i) => i.type !== "LABEL" && (host.rejectPaths || i.type !== "PATH"))
        ) {
          window.postMessage(
            { id: id + "_ERROR" + nonce, data: { message: "Only labels accepted" } },
            location.origin,
          )
          return
        }
        const result = {
          name: userId,
          players: [],
          metadata: {},
          scale: host.zoom,
          ready: true,
          dpi: 100,
          role,
          width: 1000,
          height: 800,
          permissions: [],
        }
        const items = id.includes("_LOCAL_") ? host.local : host.items
        if (id === "OBR_POPOVER_GET_WIDTH") result.width = host.open?.width
        if (id === "OBR_PLAYER_GET_SELECTION") result.selection = host.selection ?? ["a"]
        if (id === "OBR_SCENE_GET_METADATA") result.metadata = host.metadata
        if (id === "OBR_SCENE_SET_METADATA") {
          Object.assign(host.metadata, data.update)
          emit("SCENE_METADATA_EVENT_CHANGE", { metadata: host.metadata })
        }
        if (id === "OBR_CONTEXT_MENU_CREATE") host.menus.push(data)
        if (id === "OBR_POPOVER_CLOSE") host.closed = true
        if (id === "OBR_POPOVER_OPEN") host.open = data
        if (id.endsWith("GET_ALL_ITEMS")) result.items = items
        if (id.endsWith("GET_ITEMS")) result.items = items.filter((i) => data.ids.includes(i.id))
        if (id.endsWith("UPDATE_ITEMS")) {
          host.updates++
          for (const patch of data.updates)
            Object.assign(
              items.find((i) => i.id === patch.id),
              patch,
            )
          if (items === host.items) emit("SCENE_ITEMS_EVENT_CHANGE", { items })
        }
        if (id.endsWith("ADD_ITEMS")) items.push(...data.items)
        if (id.endsWith("DELETE_ITEMS")) host.local = items.filter((i) => !data.ids.includes(i.id))
        e.source.postMessage({ id: id + "_RESPONSE" + nonce, data: result }, location.origin)
      })
      emit("READY", { ref: "test", userId })
    },
    { key, role, userId, unit: assigned === true ? blank("Guard") : assigned || null, metadata },
  )
}
async function movePopup(dx, dy) {
  await page.evaluate(async () => {
    const frame = document.createElement("iframe")
    frame.hidden = true
    frame.src = "background.html?obrref=" + new URL(location.href).searchParams.get("obrref")
    const ready = new Promise((resolve) => (frame.onload = resolve))
    document.body.append(frame)
    await ready
    frame.contentWindow.postMessage(
      { id: "OBR_READY", data: { ref: "test", userId: "user" } },
      location.origin,
    )
  })
  await page.waitForFunction(() => host.menus.length === 3)
  const box = await button("Move window").boundingBox()
  await page.mouse.move(box.x + 22, box.y + 13)
  await page.mouse.down()
  await page.mouse.move(box.x + 22 + dx, box.y + 13 + dy, { steps: 5 })
  await page.mouse.up()
  await page.waitForFunction(() => host.open?.url.includes("move="))
  const popup = await page.evaluate(() => host.open)
  assert.equal(popup.transformOrigin.horizontal, "LEFT")
  assert.ok(popup.anchorPosition.left >= 8 && popup.anchorPosition.left + popup.width <= 992)
  assert.ok(popup.anchorPosition.top >= 8 && popup.anchorPosition.top + popup.height <= 792)
  return new URL(popup.url).pathname.slice(1) + new URL(popup.url).search + "&"
}
async function linkedTest(data, bandKey, placed) {
  const library = "index.html?view=library&",
    card = "index.html?token=a&view=card&"
  const openEntry = () => page.locator(".lib-entry").first().click()
  const unit = () => page.evaluate((k) => host.items[0].metadata[k], key)
  const scene = () => page.evaluate(() => host.metadata)
  const scenePlan = () => page.evaluate((k) => host.metadata[k].plan, bandKey)
  const save = async () => {
    await click("Keep model")
    await click("Save warband")
    await page.getByText("Scene updated.").waitFor()
  }
  await page.setViewportSize({ width: 525, height: 720 })
  await host(library, "GM", placed, data)
  await click("Scene")
  await openEntry()
  await button("Edit").first().click()
  await click("Remove Blade")
  await field("Model name").fill("Unsaved model")
  const moved = await movePopup(145, 34)
  assert.ok((await page.evaluate(() => host.open.anchorPosition.left)) > 300)
  await host(moved, "GM", placed, data)
  await button("Add Blade").waitFor()
  assert.equal(await field("Model name").inputValue(), "Unsaved model")
  assert.equal(await button("Remove Blade").count(), 0)
  await field("Model name").fill("Ada")
  await save()
  const edited = await unit()
  assert.deepEqual(edited.profile.kit.ids, [])
  assert.equal(edited.profile.ducats, "60")
  assert.equal(edited.state.blood, 3)
  assert.equal(edited.state.elevation, -1.5)
  assert.deepEqual((await scenePlan()).members[1].items, ["blade"])
  const updated = await scene()
  await host(card, "PLAYER", edited, updated)
  await click("Edit loadout")
  await click("Add Blade")
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  assert.deepEqual((await scenePlan()).members[0].items, ["blade"])
  assert.equal((await scene())[bandKey].owner, "another-player")
  const newUnit = await unit()
  await host(card, "GM", newUnit, await scene())
  await click("Edit loadout")
  await click("Remove Blade")
  const movedSheet = await movePopup(-200, 12)
  await host(movedSheet, "GM", newUnit, data)
  await button("Add Blade").waitFor()
  assert.equal(await button("Remove Blade").count(), 0)
  await click("Cancel")
  await host("index.html?view=manager&", "GM", true, data)
  await click("Items")
  await click("Edit Blade")
  await field("Ducats").fill("44")
  const movedManager = await movePopup(-100, -45)
  await host(movedManager, "GM", true, data)
  await button("Keep changes").waitFor()
  assert.equal(await field("Ducats").inputValue(), "44")
  await host(library, "PLAYER", placed, data, "another-player")
  await click("Scene")
  await openEntry()
  await button("Edit").first().click()
  await click("Remove Blade")
  await click("Keep model")
  await page.evaluate(() => (host.deny = true))
  await click("Save warband")
  await page.getByRole("alert").first().waitFor()
  assert.deepEqual((await scenePlan()).members[0].items, ["blade"])
  assert.deepEqual(await unit(), placed)
  await page.evaluate(() => (host.deny = false))
  await click("Save warband")
  await page.getByText("Scene updated.").waitFor()
  assert.deepEqual((await unit()).profile.kit.ids, [])
  await host(library, "GM", false, data)
  await page.locator(".lib-entry").filter({ hasText: "Dawn (copy)" }).first().click()
  assert.equal(await field("Reserve").count(), 0)
  await button("Assign to selected token").first().click()
  await click("Confirm")
  await page.getByText(/Battle state preserved/).waitFor()
  const personal = await unit()
  const ownBand = personal.profile.kit.settings.link.band
  const fromLocal = () =>
    page.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem("io.github.masternoiza.skirmish/library/v1/user")).find(
          (w) => w.id === id,
        ).members[0].items,
      ownBand,
    )
  await host(card, "GM", personal, data)
  await click("Edit loadout")
  await click("Remove Blade")
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  assert.deepEqual(await fromLocal(), [])
  const personalWithout = await unit()
  await host(card, "PLAYER", personalWithout, data, "other-client")
  await click("Edit loadout")
  await click("Add Blade")
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  assert.deepEqual(await fromLocal(), [])
  const remote = await unit()
  await host("background.html?", "GM", remote, data)
  await page.waitForFunction(
    (id) =>
      JSON.parse(localStorage.getItem("io.github.masternoiza.skirmish/library/v1/user")).find(
        (w) => w.id === id,
      ).members[0].items.length === 1,
    ownBand,
  )
  assert.deepEqual(await fromLocal(), ["blade"])
  await host(library, "GM", remote, data)
  await page.locator(".lib-entry").filter({ hasText: "Dawn (copy)" }).first().click()
  await button("Edit").first().click()
  await click("Remove Blade")
  await click("Keep model")
  await click("Save warband")
  await page.getByText("Saved in this browser.").waitFor()
  assert.deepEqual((await unit()).profile.kit.ids, [])
  assert.deepEqual((await scenePlan()).members[0].items, ["blade"])
  const oldLink = structuredClone(edited)
  oldLink.profile.kit.settings.link = {
    band: data[bandKey].plan.id,
    member: data[bandKey].plan.members[0].id,
  }
  await host(library, "GM", oldLink, data)
  await click("Scene")
  await openEntry()
  await click("Use warband loadout")
  await click("Confirm")
  await page.getByText("Token loadout updated.").waitFor()
  assert.deepEqual((await unit()).profile.kit.ids, ["blade"])
  assert.equal((await unit()).state.blood, 3)
  await host(library, "GM", oldLink, data)
  await click("Scene")
  await openEntry()
  await click("Use token loadout")
  await click("Save warband")
  await page.getByText("Scene updated.").waitFor()
  assert.deepEqual((await scenePlan()).members[0].items, [])
  await page.evaluate((k) => {
    host.metadata[k].plan.members[0].items = ["blade"]
    host.metadata[k].revision = "fresh"
    emit("SCENE_METADATA_EVENT_CHANGE", { metadata: host.metadata })
  }, bandKey)
  await button("Use token loadout").waitFor()
  assert.equal(await button("Save draft as private copy").count(), 0)
  console.log(
    "Linked loadouts passed: both directions, scene and private, GM and player, denied updates, remote catch-up, three popover moves with drafts",
  )
}

async function libraryTest(scene) {
  const url = "index.html?view=library&"
  const openEntry = () => page.locator(".lib-entry").first().click()
  const exportPlan = async () => {
    const [file] = await Promise.all([page.waitForEvent("download"), click("Export JSON")])
    return JSON.parse(readFileSync(await file.path(), "utf8"))
  }
  const upload = async (data) =>
    field("Import JSON").setInputFiles({
      name: "warband.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await page.setViewportSize({ width: 320, height: 660 })
  await host(url, "PLAYER", false, scene)
  await click("New warband")
  await field("Warband name").fill("Dawn")
  await field("Roster budget (D)").fill("90")
  await field("Force threshold (D)").fill("90")
  await click("Recruit model")
  await field("Model name").fill("Ada")
  await field("Unit type").selectOption("guard")
  await click("Add Blade")
  await fits()
  await click("Keep model")
  await click("Save Ada as template")
  await click("Confirm")
  await page.getByText(/Template saved/).waitFor()
  await field("From template").selectOption({ index: 1 })
  assert.equal(await field("Force").count(), 0)
  await click("Save warband")
  await page.getByText("Saved in this browser.").waitFor()
  assert.match(await text(".lib-summary"), /130 \/ 90 D/)
  assert.match(await text(".lib-summary"), /Battle defaults/)
  assert.match(await text(".warning"), /exceeds/)
  assert.equal(await button("Assign to selected token").count(), 0)
  await fits()
  const saved = await exportPlan()
  assert.notEqual(saved.members[0].id, saved.members[1].id)
  await click("Share to scene")
  await click("Confirm")
  await page.getByText(/Shared with the scene/).waitFor()
  const data = await page.evaluate(() => host.metadata)
  const bandKey = Object.keys(data).find((k) => k.includes("/band-"))
  assert.equal(data[bandKey].owner, "user")
  assert.deepEqual(data[bandKey].plan, saved)
  await click("Library")
  await click("Templates")
  await openEntry()
  const template = await exportPlan()
  assert.equal(template.kind, "template")
  await page.evaluate(() => localStorage.clear())
  await host(url, "PLAYER", false, data)
  await upload({ ...saved, version: 4 })
  await page.getByRole("alert").waitFor()
  assert.equal(await page.locator(".lib-entry").count(), 0)
  await upload(saved)
  await page.getByText(/Imported and checked/).waitFor()
  await button("Edit").first().click()
  await field("Model name").fill("Bea")
  await click("Keep model")
  await click("Save warband")
  await page.getByText("Saved in this browser.").waitFor()
  assert.equal((await exportPlan()).members[0].name, "Bea")
  await click("Library")
  await upload(saved)
  await click("Confirm")
  await page.getByText(/Imported and checked/).waitFor()
  assert.notEqual((await exportPlan()).id, saved.id)
  await click("Library")
  await upload(template)
  await page.getByText(/Imported and checked/).waitFor()
  assert.deepEqual(await exportPlan(), template)
  await click("Library")
  await click("Scene")
  await openEntry()
  await page.locator(".lib-settings summary").click()
  await field("Roster budget (D)").fill("100")
  await page.evaluate((k) => {
    host.metadata[k].revision = "changed"
    emit("SCENE_METADATA_EVENT_CHANGE", { metadata: host.metadata })
  }, bandKey)
  await page.getByText(/Changed elsewhere/).waitFor()
  assert.ok(await button("Save warband").isDisabled())
  await click("Save draft as private copy")
  await page.getByText("Saved a separate private copy.").waitFor()
  assert.notEqual((await exportPlan()).id, saved.id)
  data[bandKey].owner = "another-player"
  await host(url, "PLAYER", false, data)
  await click("Scene")
  await openEntry()
  assert.equal(await button("Edit").count(), 0)
  assert.equal(await button("Unshare").count(), 0)
  assert.equal(await field("Force").count(), 0)
  const old = blank("Old")
  old.state.elevation = -1.5
  await host(url, "GM", old, data)
  await click("Scene")
  await openEntry()
  await page.evaluate(() => {
    host.selection = []
  })
  await button("Assign to selected token").first().click()
  await page.getByText(/Select one character/).waitFor()
  await page.evaluate(() => {
    host.selection = ["a"]
  })
  await button("Assign to selected token").first().click()
  await page.evaluate((k) => {
    host.items[0].metadata[k].state.blood = 3
  }, key)
  await click("Confirm")
  await page.getByText(/Battle state preserved/).waitFor()
  const placed = await page.evaluate((k) => host.items[0].metadata[k], key)
  assert.equal(placed.profile.model, "Ada")
  assert.equal(placed.state.blood, 3)
  assert.equal(placed.state.elevation, -1.5)
  assert.equal(placed.profile.kit.settings.link.member, saved.members[0].id)
  await page.locator(".lib-settings summary").click()
  await field("Roster budget (D)").fill("120")
  await click("Save warband")
  await page.getByText(/Scene updated/).waitFor()
  assert.equal(await page.evaluate((k) => host.metadata[k].owner, bandKey), "another-player")
  await click("Unshare")
  await click("Confirm")
  await page.getByText("No warbands shared yet.").waitFor()
  assert.deepEqual(await page.evaluate((k) => host.items[0].metadata[k], key), placed)
  assert.ok(await page.evaluate((k) => !host.metadata[k], bandKey))
  await fits()
  await host("index.html?token=a&view=card&", "GM", false, data)
  await click("Assign warband member")
  await page.waitForFunction(() => host.open?.url.includes("target=a"))
  await host(url + "target=a&", "GM", false, data)
  await click("Scene")
  await openEntry()
  await button("Assign to this token").first().click()
  await click("Confirm")
  await page.waitForFunction(() => host.closed)
  assert.equal(await page.evaluate((k) => host.items[0].metadata[k].profile.model, key), "Ada")
  await linkedTest(data, bandKey, placed)
  // Same file as a live warband and a reusable roster with entirely separate IDs.
  await page.setViewportSize({ width: 320, height: 680 })
  await host(url, "GM", placed, data, "template-test")
  await upload(saved)
  await page.getByText(/Imported and checked/).waitFor()
  await click("Library")
  await click("Templates")
  await upload(saved)
  await page.getByText(/Warband template saved/).waitFor()
  assert.equal(await button("Assign to selected token").count(), 0)
  assert.equal(await button("Share to scene").count(), 0)
  assert.equal(await field("Reserve").count(), 0)
  await fits()
  const file = await exportPlan()
  assert.equal(file.kind, "warband")
  assert.equal("asTemplate" in file, false)
  assert.notEqual(file.id, saved.id)
  assert.deepEqual(
    file.members.map((m) => m.items),
    saved.members.map((m) => m.items),
  )
  await page.locator(".lib-settings summary").click()
  await field("Roster budget (D)").fill("120")
  await click("Save template")
  await page.getByText("Saved in this browser.").waitFor()
  assert.equal(await page.evaluate(() => host.updates), 0)
  assert.deepEqual(await page.evaluate(() => host.metadata), data)
  await click("Library")
  assert.equal(await button("Templates").getAttribute("aria-pressed"), "true")
  assert.equal(await page.locator(".lib-entry").count(), 1)
  await upload(saved)
  await click("Cancel")
  assert.equal(await page.locator(".lib-entry").count(), 1)
  await host(url, "GM", placed, data, "template-test")
  await openEntry()
  assert.deepEqual(await exportPlan(), saved)
  await click("Library")
  await click("Templates")
  await openEntry()
  assert.equal(await field("Force").count(), 0)
  await click("Create warband")
  await page.locator("dialog input").fill("Dawn II")
  await click("Confirm")
  await page.getByText(/Private warband created/).waitFor()
  const created = await exportPlan()
  assert.equal(created.name, "Dawn II")
  assert.notEqual(created.id, file.id)
  assert.notEqual(created.members[0].id, file.members[0].id)
  assert.equal(created.members[1].fielded, true)
  await field("From template").selectOption({ index: 2 })
  assert.equal(await page.locator(".lib-member").count(), 3)
  await click("Save warband")
  await page.getByText("Saved in this browser.").waitFor()
  await click("Library")
  assert.equal(await page.locator(".lib-entry").count(), 2)
  await click("Templates")
  await openEntry()
  assert.equal(await page.locator(".lib-member").count(), 2)
  console.log(
    "Warband templates passed: import routing, same IDs in source file, storage, editable roster, independent private copies and model recruitment",
  )
  console.log(
    "Warbands passed: drafts, templates, portable files, budgets, reserves, scene sharing, stale revisions, roles and both GM routes",
  )
}

async function sdk() {
  await page.setViewportSize({ width: 365, height: 485 })
  await host("index.html?token=a&view=card&", "PLAYER", false)
  await page.getByText("No unit assigned.").waitFor()
  assert.equal(await button("Assign unit").count(), 0)
  await host("index.html?token=a&view=card&", "GM", false)
  await click("Assign unit")
  await field("Unit name *").fill("Test Guard")
  await click("Save profile")
  assert.equal(await text("h2"), "Test Guard")
  await host("index.html?token=a&view=controls&")
  const plus = button("Add blood")
  await plus.evaluate((el) => {
    for (let i = 0; i < 10; i++) el.click()
  })
  await page.waitForFunction(() => document.querySelector(".blood b").textContent === "10")
  assert.equal(await page.evaluate(() => host.items[0].metadata.external), "keep")
  await page.evaluate(() => (host.deny = true))
  await click("Add blessing")
  await page.getByText(/Permission denied/).waitFor()
  assert.equal(await text(".blessing b"), "0")
  await page.evaluate(() => emit("ROOM_PERMISSIONS_EVENT_CHANGE", { permissions: [] }))
  await page.waitForFunction(() => host.closed)
  await host("index.html?token=a&view=card&")
  await button("Add blood").waitFor()
  assert.equal(await button("Edit").count(), 0)
  await host("index.html?view=manager&", "GM")
  await page.locator("input[type=file]").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(catalog)),
  })
  await click("Confirm")
  await click("Publish")
  await click("Confirm")
  await page.getByText("Published successfully.").waitFor()
  const scene = await page.evaluate(() => host.metadata)
  await click("Items")
  await click("Edit Blade")
  await field("Ducats").fill("8")
  await click("Keep changes")
  const [download] = await Promise.all([page.waitForEvent("download"), click("Export")])
  const exported = JSON.parse(readFileSync(await download.path(), "utf8"))
  assert.equal(exported.items.find((o) => o.id === "blade").ducats, 8)
  await click("Discard")
  await click("Confirm")
  assert.deepEqual(await page.evaluate(() => host.metadata), scene)
  await fits()
  await host("index.html?view=manager&", "PLAYER", true, scene)
  await page.getByText("Test arsenal").waitFor()
  assert.equal(await page.locator("input[type=file]").count(), 0)
  assert.equal(await button("Add item").count(), 0)
  const card = "index.html?token=a&view=card&"
  const savedUnit = () => page.evaluate((key) => host.items[0].metadata[key], key)
  await host(card, "GM", false, scene)
  await click("Assign from armoury")
  await field("Faction / list").selectOption("test")
  await field("Unit type").selectOption("guard")
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  const raw = await savedUnit()
  await host(card, "PLAYER", raw, scene)
  await click("Edit loadout")
  assert.equal(await field("Model name").count(), 0)
  assert.equal(await button("Remove Built-in coat").count(), 0)
  assert.equal(await button("Add Other blade").count(), 0)
  assert.equal(await button("Add Hilt").count(), 0)
  await field("Show all items").check()
  assert.ok(await button("Add Other blade").isDisabled())
  await field("Show all items").uncheck()
  await click("Add Blade")
  await button("Add Hilt").waitFor()
  await fits()
  await page.evaluate((key) => {
    host.items[0].metadata[key].state.blood = 3
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  }, key)
  await click("Save loadout")
  await page.locator(".weapon").waitFor()
  assert.equal((await savedUnit()).profile.ducats, "65")
  assert.equal(await text(".blood b"), "3")
  const equipped = await savedUnit()
  await host("index.html?token=a&view=read&", "PLAYER", equipped, scene)
  await page.locator(".weapon summary").click()
  assert.match(await page.locator(".weapon").innerText(), /light blade/)
  assert.equal(await button("Edit loadout").count(), 0)
  await host(card, "PLAYER", equipped, scene)
  await page.evaluate(() => (host.deny = true))
  await click("Edit loadout")
  await click("Remove Blade")
  await click("Save loadout")
  await page.getByText(/Permission denied/).waitFor()
  assert.deepEqual(await savedUnit(), equipped)
  console.log(
    "SDK fixture passed: GM publication, player loadouts, marker preservation, read-only and denied writes",
  )
  await page.evaluate(() => emit("PLAYER_EVENT_CHANGE", { player: { role: "GM" } }))
  await page.waitForFunction(() => host.closed)
  await host("index.html?token=a&view=read&")
  await page.getByText("Read only").waitFor()
  assert.equal(await button("Add blood").count(), 0)
  assert.equal(await button("Edit").count(), 0)
  await page.evaluate((key) => {
    host.items[0].metadata[key].state.condition = "Down"
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  }, key)
  await page.locator(".down-effects").waitFor()
  await page.evaluate((key) => {
    host.items[0].metadata[key].state.condition = "Out of Action"
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  }, key)
  await page.locator(".down-effects").waitFor({ state: "detached" })
  await page.evaluate(() => {
    host.items[0].visible = false
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  })
  await page.waitForFunction(() => host.closed)
  assert.equal(await page.locator("h2").count(), 0)
  await host("index.html?token=a&view=card&", "GM")
  await click("Edit")
  assert.equal(await field("Model height").inputValue(), "")
  await field("Model height").fill("40 mm")
  await field("Model name").fill("GM edit")
  await click("Save profile")
  assert.equal(await text("h2"), "GM edit")
  assert.equal(await text('.stats [title="Model height"] b'), "40 mm")
  assert.equal(await text(".tr-height"), "1.57″")
  await click("Edit")
  await page.evaluate((key) => {
    host.items[0].metadata[key].profile.model = "Other client"
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  }, key)
  await click("Save profile")
  await page.getByText(/Profile changed elsewhere/).waitFor()
  await click("Cancel")
  assert.equal(await text("h2"), "Other client")
  await page.evaluate(() => emit("SCENE_EVENT_READY_CHANGE", { ready: false }))
  await page.waitForFunction(() => host.closed)
  await libraryTest(scene)
  const manifest = await (await page.request.get(origin + "manifest.json")).json()
  await host(manifest.action.popover.slice(1) + "?")
  await click("Tutorial")
  await page.getByRole("button", { name: /Choose a warband/ }).click()
  await page.getByText(/Open Warbands → Templates/).waitFor()
  await fits()
  await click("Tools")
  await click("Armoury")
  await page.waitForFunction(() => host.open?.url.includes("view=manager"))
  await host(manifest.background_url.slice(1) + "?")
  await page.waitForFunction(() => host.local.length === 3 && host.menus.length === 3)
  const initial = await page.evaluate(() => host.local)
  assert.ok(
    initial.every((i) => i.type === "LABEL" && i.attachedTo === "a" && i.disableHit && !i.image),
  )
  assert.deepEqual(
    initial.map((i) => i.text.plainText),
    ["ST", "○", "△ 0″"],
  )
  await page.evaluate((key) => {
    const token = host.items[0]
    // Simulate remnants of both older releases, plus a native name label.
    host.local.push(
      { id: "old", type: "LABEL", metadata: { [key.replace("/unit", "/overlay")]: "a/0" } },
      { id: "billboard", type: "BILLBOARD", metadata: { [key.replace("/unit", "/overlay")]: "a" } },
    )
    token.textItemType = "LABEL"
    token.text = { plainText: "Test name" }
    Object.assign(token.metadata[key].state, {
      blood: 1,
      blessing: 1,
      tracking: true,
      infection: 1,
      condition: "Down",
      elevation: -1.5,
    })
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  }, key)
  await page.waitForFunction(() => host.local.length === 12)
  const items = await page.evaluate(() => host.local)
  const full = items.filter((i) => i.type === "LABEL")
  const paths = items.filter((i) => i.type === "PATH")
  assert.equal(paths.length, 6)
  const overlay = key.replace("/unit", "/overlay")
  for (const [index, marker] of ["blood", "blessing", "infection"].entries()) {
    const part = (name) => paths.find((i) => i.metadata[overlay] === "a/" + marker + "/" + name)
    const icon = part("icon")
    const plate = part("plate")
    assert.equal(plate.style.fillColor, full[index].style.backgroundColor)
    assert.deepEqual(plate.position, icon.position)
    assert.ok(icon.zIndex > plate.zIndex && icon.commands.length > 20)
    assert.ok(icon.position.x < full[index].position.x)
    assert.ok(icon.commands.every((c) => c.slice(1).every(Number.isFinite)))
  }
  assert.deepEqual(
    full.map((i) => i.text.plainText),
    ["1", "1", "1", "DN", "○", "△ −1.5″"],
  )
  assert.ok(full[0].position.y > initial[0].position.y)
  for (const count of [0, 1]) {
    await page.evaluate(
      ({ key, count }) => {
        host.items[0].metadata[key].state.infection = count
        emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
      },
      { key, count },
    )
    await page.waitForFunction(
      (count) =>
        host.local.length === 9 + 3 * count &&
        host.local.some((i) => i.text?.plainText === "△ −1.5″"),
      count,
    )
    assert.deepEqual(
      await page.evaluate(() =>
        host.local.filter((i) => i.type === "LABEL").map((i) => i.text.plainText),
      ),
      ["1", "1", ...(count ? ["1"] : []), "DN", "○", "△ −1.5″"],
    )
  }
  // Change only the camera. Project the local label positions back to screen pixels.
  for (const zoom of [0.25, 0.5, 2, 4, 1]) {
    await page.evaluate((value) => (host.zoom = value), zoom)
    await page.waitForFunction(
      () => Math.abs((host.local[0].position.y - 150) * host.zoom - 36) < 0.01,
    )
    const scaled = await page.evaluate(() => host.local.filter((i) => i.type === "PATH"))
    for (const i of scaled) {
      const base = paths.find((p) => p.metadata[overlay] === i.metadata[overlay])
      assert.ok(Math.abs((i.position.x - 100) * zoom - (base.position.x - 100)) < 0.01)
      assert.ok(Math.abs((i.position.y - 150) * zoom - (base.position.y - 150)) < 0.01)
      assert.ok(Math.abs(i.scale.x * zoom - base.scale.x) < 0.01)
    }
    const positions = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d")
      ctx.font = "bold 14px Arial"
      return host.local
        .filter((i) => i.type === "LABEL")
        .map((i) => {
          const half = ctx.measureText(i.text.plainText).width / 2 + i.text.style.padding
          const x = (i.position.x - 100) * host.zoom
          return { x, left: x - half, right: x + half }
        })
    })
    positions.forEach((p, i) => {
      assert.ok(Math.abs(p.x - (full[i].position.x - 100)) < 0.01)
      if (i) assert.ok(p.left > positions[i - 1].right)
    })
  }
  const menus = await page.evaluate(() => host.menus.map((m) => m.icons[0]))
  assert.deepEqual(
    menus.map((m) => m.label),
    ["Statblock", "View Statblock", "Terrain Card"],
  )
  assert.deepEqual(menus[2].filter.every, [
    { key: "type", value: "IMAGE" },
    { key: "layer", value: "PROP" },
  ])
  assert.deepEqual(menus[0].filter.permissions, ["UPDATE"])
  assert.deepEqual(menus[1].filter.roles, ["PLAYER"])
  assert.equal(menus[1].filter.permissions, undefined)
  await page.evaluate(() =>
    emit("CONTEXT_MENU_EVENT_CLICK", { id: host.menus[1].id, context: { items: host.items } }),
  )
  await page.waitForFunction(() => host.open?.url.includes("view=read"))
  await page.evaluate(() =>
    emit("CONTEXT_MENU_EVENT_CLICK", { id: host.menus[0].id, context: { items: host.items } }),
  )
  await page.waitForFunction(() => host.open?.url.includes("view=card"))
  assert.match(await page.evaluate(() => host.open.url), /token=a&view=card/)
  await page.evaluate(() => {
    host.items.push({ ...host.items[0], id: "b" })
    host.items[0].position.x += 70
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  })
  await page.waitForFunction(() => host.local.length === 24)
  assert.deepEqual(
    await page.evaluate(() => [...new Set(host.local.map((i) => i.attachedTo))].sort()),
    ["a", "b"],
  )
  assert.ok(
    await page.evaluate(() =>
      host.local.every((i) => i.disableHit && ["LABEL", "PATH"].includes(i.type)),
    ),
  )
  assert.equal(await page.evaluate(() => host.local[0].position.x), full[0].position.x + 70)
  // Missing camera scale must not leave the map without labels.
  await page.evaluate(() => (host.zoom = 0))
  await page.waitForFunction(() => host.local.length === 2)
  assert.ok(await page.evaluate(() => host.local.every((i) => i.text.plainText.includes("−1.5″"))))
  await page.evaluate(() => {
    host.items[0].visible = false
    host.items.pop()
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  })
  await page.waitForFunction(() => !host.local.length)
  const measurements = await page.evaluate(() => host.measurements)
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(() => host.measurements), measurements)
  await page.evaluate(() => {
    host.zoom = 1
    host.rejectPaths = true
    host.items[0].visible = true
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  })
  await page.waitForFunction(() => host.local.length === 6)
  assert.ok(
    await page.evaluate(
      () =>
        host.local.every((i) => i.type === "LABEL") &&
        host.local.some((i) => i.text.plainText === "☣ 1"),
    ),
  )
  console.log(
    "SDK fixture passed: native labels and icons, camera zoom, fallback, elevation, menu filters, assignment, quick clicks, roles, hiding, movement, copies, cleanup",
  )
}
async function fireteamTest(scene) {
  const url = "index.html?view=library&"
  const plan = {
    version: 1,
    kind: "warband",
    id: "ft",
    name: "Red Patrol",
    list: "red",
    rosterDucats: 140,
    fieldStrength: null,
    ducats: null,
    glory: null,
    campaign: false,
    members: ["redl", "redy", "reddog"].map((template, i) => ({
      template,
      id: "m" + i,
      name: i === 2 ? "Scout" : "Rook",
      fielded: i !== 2,
      items: [],
    })),
  }
  const upload = (data) =>
    field("Import JSON").setInputFiles({
      name: "team.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    })
  const exported = async () => {
    const [download] = await Promise.all([page.waitForEvent("download"), click("Export JSON")])
    return JSON.parse(readFileSync(await download.path(), "utf8"))
  }
  await host(url, "PLAYER", false, {}, "bond-user")
  await page.getByText(/Ask the GM to publish an armoury for this scene/).waitFor()
  assert.equal(await field("Import JSON").count(), 0)
  await page.evaluate((metadata) => {
    host.metadata = metadata
    emit("SCENE_METADATA_EVENT_CHANGE", { metadata })
  }, scene)
  await upload({
    ...plan,
    id: "workshop",
    list: "wis",
    name: "Workshop",
    members: ["wish", "wisa"].map((template, i) => ({ ...plan.members[i], template })),
  })
  await page.getByText(/Imported and checked/).waitFor()
  await page.getByLabel(/Alchemist for/).selectOption("m1")
  await click("Save warband")
  await page.getByText("Saved in this browser.").waitFor()
  assert.deepEqual((await exported()).bonds, [{ construct: "m0", alchemist: "m1" }])
  await fits()
  console.log("House of Wisdom bond assigned and exported")
  await host(url, "PLAYER", false, scene)
  await upload(plan)
  await page.getByText(/Imported and checked/).waitFor()
  await click("Add fireteam")
  await field("Fireteam source").selectOption("hound")
  await field("Second model").selectOption("m0")
  assert.ok(await button("Keep fireteam").isDisabled())
  await field("Second model").selectOption("m2")
  await fits()
  const moved = await movePopup(63, 20)
  await host(moved, "PLAYER", false, scene)
  await button("Keep fireteam").waitFor()
  assert.equal(await field("Fireteam source").inputValue(), "hound")
  assert.equal(await field("Second model").inputValue(), "m2")
  await click("Keep fireteam")
  assert.match(await text(".lib-summary"), /145 \/ 140 D/)
  assert.doesNotMatch(await text(".lib-summary"), /105 D/)
  assert.match(await text(".ft-pair"), /01 · Rook.*03 · Scout/)
  assert.equal(await page.locator(".ft-partner").count(), 2)
  await click("Edit fireteam 1")
  await field("First model").selectOption("m1")
  await click("Keep fireteam")
  await click("Save warband")
  await page.getByText("Saved in this browser.").waitFor()
  const file = await exported()
  assert.deepEqual(file.fireteams, [{ first: "m1", second: "m2", source: "hound" }])
  await fits()
  await click("Share to scene")
  await click("Confirm")
  await page.getByText(/Shared with the scene/).waitFor()
  const shared = await page.evaluate(() => host.metadata)
  await host(url, "PLAYER", false, shared, "team-viewer")
  await click("Scene")
  await page.locator(".lib-entry").first().click()
  assert.match(await text(".ft-pair"), /02 · Rook.*03 · Scout/)
  assert.equal(await button("Disband fireteam 1").count(), 0)
  await host(url, "GM", false, shared, "team-gm")
  await click("Scene")
  await page.locator(".lib-entry").first().click()
  await click("Disband fireteam 1")
  await click("Confirm")
  await click("Save warband")
  await page.getByText("Scene updated.").waitFor()
  assert.equal(await page.evaluate(() => host.updates), 0)
  assert.equal((await exported()).fireteams, undefined)
  await click("Library")
  await click("Templates")
  await upload(file)
  await page.getByText(/Warband template saved/).waitFor()
  await click("Create warband")
  await click("Confirm")
  await page.getByText(/Private warband created/).waitFor()
  const copy = await exported()
  assert.notEqual(copy.fireteams[0].first, "m1")
  assert.equal(copy.fireteams[0].first, copy.members[1].id)
  assert.equal(copy.fireteams[0].second, copy.members[2].id)
  await button("Edit").nth(1).click()
  await field("Model name").fill("New name")
  await click("Keep model")
  assert.match(await text(".ft-pair"), /New name/)
  await click("Duplicate Scout")
  assert.equal(await page.locator(".ft-partner").count(), 2)
  await button("Remove Scout").first().click()
  await click("Confirm")
  await page.locator(".ft-pair").waitFor({ state: "detached" })
  assert.equal(await page.locator(".ft-partner").count(), 0)
  await fits()
  await click("Add fireteam")
  await field("Second model").selectOption(copy.members[1].id)
  await click("Keep fireteam")
  await button("Edit").nth(1).click()
  await field("Unit type").selectOption("redt")
  await click("Keep model")
  await page.getByText(/previous fireteam was disbanded/).waitFor()
  assert.equal(await page.locator(".ft-partner").count(), 0)
  console.log(
    "Fireteams passed: pair, change, reserve costs, scene roles, template copies, removal, narrow viewport",
  )
}

async function goeticTest(scene, c) {
  const card = "index.html?token=a&view=card&"
  await host(card, "GM", false, scene)
  await click("Assign from armoury")
  await field("Faction / list").selectOption("slo")
  await field("Unit type").selectOption("slohk")
  await click("Goetic Powers")
  assert.equal(await field("Category").inputValue(), "Goetic Powers")
  assert.equal(await button("Add Blessing of the Serpent Moon").count(), 0)
  await click("Add Dispassionate Gaze")
  await click("Add Infernal Challenge")
  assert.match(await text(".power-filter"), /2 \/ 2 purchased/)
  await fits()
  await click("Save loadout")
  await page.locator(".powers").waitFor()
  await click("Add sin")
  await page.waitForFunction((k) => host.items[0].metadata[k].state.sin === 1, key)
  await fits()
  await click("Remove sin")
  await page.waitForFunction((k) => host.items[0].metadata[k].state.sin === 0, key)
  assert.equal(await page.locator(".power-row").count(), 3)
  assert.match(await text(".powers"), /Blood Magic.*Spell · 1 Sin/)
  assert.doesNotMatch(await text(".abilities"), /Blood Magic/)
  await fits()
  const raw = await page.evaluate((key) => host.items[0].metadata[key], key)
  await host(card, "PLAYER", raw, scene)
  await click("Edit loadout")
  await click("Goetic Powers")
  await click("Add Raining Blood")
  assert.match(await text(".kit-alert"), /Purchased Goetic Powers · 3, limit 2/)
  assert.ok(await button("Save loadout").isEnabled())
  await click("Remove Dispassionate Gaze")
  await click("Save loadout")
  await page.locator(".powers").getByText("Raining Blood", { exact: true }).waitFor()
  const spell = page.locator(".power-row").filter({ hasText: "Raining Blood" }).first()
  await spell.locator("summary").click()
  assert.match(await spell.innerText(), /Blood/i)
  assert.ok((await spell.locator("details").innerText()).length > 14)
  assert.match(await text(".powers"), /1–3 Sin/)
  await page.locator(".casting summary").click()
  await fits()
  const heart = c.items.find((o) => o.list === "slo" && o.name === "Black Heart").id
  const p = {
    version: 1,
    kind: "warband",
    id: "pwtest",
    name: "Order",
    list: "slo",
    campaign: false,
    rosterDucats: null,
    fieldStrength: null,
    ducats: null,
    glory: null,
    members: ["sloso", "slopr", "slohk"].map((template, i) => ({
      template,
      id: "m" + i,
      name: "Model " + i,
      fielded: i !== 1,
      items: i ? [heart] : [],
    })),
  }
  await host("index.html?view=library&", "PLAYER", false, scene, "slo-owner")
  await field("Import JSON").setInputFiles({
    name: "powers.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  })
  await page.getByText(/Imported and checked/).waitFor()
  await button("Edit").first().click()
  await click("Goetic Powers")
  const option = page.locator(".offer").filter({ has: button("Add Black Heart") })
  assert.match(await option.innerText(), /Roster · 2 \/ 2/)
  await click("Add Black Heart")
  assert.match(await text(".kit-alert"), /Black Heart · 3 in roster/)
  await click("Remove Black Heart")
  await click("Add Blessing of the Serpent Moon")
  await fits()
  await click("Keep model")
  assert.match(await page.locator(".lib-powers").first().textContent(), /2\/4\/6 Sin/)
  await click("Save warband")
  await button("Edit").nth(1).click()
  await click("Goetic Powers")
  assert.match(await option.innerText(), /Roster · 2 \/ 2/)
  await fits()
  console.log(
    "Goetic Powers passed: player edits, fixed spells, caps, roster including reserves, marker costs, narrow viewport",
  )
}
async function battleTest() {
  const { assignment, createPlan } = await import("../src/roster.ts")
  const { applyOperation } = await import("../src/armoury.ts")
  const { battleKey } = await import("../src/battle.ts")
  const ns = "io.github.masternoiza.skirmish"
  const book = { catalog, revision: "v1" }
  const p = {
    ...createPlan("warband", "test"),
    name: "Daybreak",
    ducats: 90,
    members: ["Ada", "Ivo"].map((name, i) => ({
      name,
      id: "m" + i,
      template: "guard",
      items: ["blade"],
      fielded: i === 0,
    })),
    fireteams: [{ first: "m0", second: "m1", source: "other" }],
  }
  const q = {
    ...createPlan("warband", "test"),
    name: "Dusk",
    members: [{ ...p.members[0], name: "Mara" }],
  }
  const k = ns + "/band-" + p.id,
    other = ns + "/band-" + q.id
  const data = {
    [ns + "/armoury"]: book,
    [k]: { owner: "owner", revision: "r", plan: p },
    [other]: { owner: "other", revision: "r", plan: q },
  }
  const assign = (m, id) => {
    const op = assignment(book, p, m)
    Object.assign(op.settings.link, { token: id, scope: "scene" })
    const u = applyOperation(undefined, op, true, book)
    Object.assign(u.state, { blood: 2, activated: true, condition: "Down", elevation: -1.5 })
    return u
  }
  const a = assign(p.members[0], "a"),
    b = assign(p.members[1], "b")
  const url = "index.html?view=battle&"
  await page.setViewportSize({ width: 320, height: 675 })
  await host("index.html?", "GM", a, data)
  await click("Battle Manager")
  await page.waitForFunction(() => host.open?.url.includes("view=battle"))
  await host(url, "GM", a, data)
  await click("Add warband")
  await field("Pick faction").selectOption("Guild")
  await field("Warband").selectOption(p.id)
  assert.ok(await field("Select Ivo").isChecked())
  await page.getByText(/Force exceeds/).waitFor()
  await field("Select Ada").uncheck()
  await page.getByText(/Fireteam 1 is split/).waitFor()
  await fits()
  await click("Add to battle")
  await page.getByText("Check scene token link").waitFor()
  await page.evaluate(
    ({ key, b }) => {
      host.items.push({ ...host.items[0], id: "b", metadata: { [key]: b } })
      emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
    },
    { key, b },
  )
  await page.getByText("1 / 1 activated").waitFor()
  await click("Add warband")
  await field("Pick faction").selectOption("Guild")
  await click("Add to battle")
  await page.locator(".battle-band").nth(1).waitFor()
  await click("Activation")
  await field("Initiative").selectOption(p.id)
  await field("Active warband").selectOption(q.id)
  await field("Shaken").last().click()
  await page.waitForFunction((k) => host.metadata[k]?.forces[1].shaken, battleKey)
  await fits()
  const snapshot = await page.evaluate(() => host.metadata)
  assert.deepEqual(snapshot[k].plan, p)
  assert.equal(snapshot[battleKey].phase, "Activation")
  assert.equal(snapshot[battleKey].forces[1].shaken, true)
  assert.equal(snapshot[battleKey].active, q.id)
  assert.deepEqual(snapshot[battleKey].forces[0].members, ["m1"])
  await click("Next turn")
  await click("Confirm")
  await page.getByText("Turn 2").waitFor()
  await click("Reset activated (1)")
  await click("Cancel")
  assert.equal(await page.evaluate(() => host.updates), 0)
  await click("Reset activated (1)")
  await click("Confirm")
  await page.getByText("0 / 1 activated").waitFor()
  const after = await page.evaluate((k) => host.items.map((i) => i.metadata[k]), key)
  assert.deepEqual(after[0], a)
  assert.deepEqual(after[1], { ...b, state: { ...b.state, activated: false } })
  await host(
    url,
    "PLAYER",
    {
      ...b,
      profile: {
        ...b.profile,
        kit: {
          ...b.profile.kit,
          settings: {
            ...b.profile.kit.settings,
            link: { ...b.profile.kit.settings.link, token: "a" },
          },
        },
      },
    },
    snapshot,
  )
  await click("Open Ivo")
  await page.waitForFunction(() => host.open?.url.includes("view=read"))
  assert.equal(await button("Edit selection").count(), 0)
  assert.ok(await button("Morale").isDisabled())
  await page.evaluate(() => {
    host.items[0].visible = false
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  })
  await button("Open Ivo").waitFor({ state: "detached" })
  assert.equal(await page.locator(".battle-state").count(), 0)
  await host(url, "GM", a, snapshot)
  await button("Edit selection").first().click()
  await click("All")
  await click("Save selection")
  await page.getByText("1 / 1 activated").waitFor()
  await click("End battle")
  await click("Confirm")
  await button("Add warband").waitFor()
  const ended = await page.evaluate(() => host.metadata)
  assert.equal(ended[battleKey], null)
  assert.deepEqual(ended[k].plan, p)
  assert.equal(await page.evaluate(() => host.updates), 0)
  console.log(
    "Battle passed: same faction, legacy reserve, split team, live tokens, privacy, phases, reset and end",
  )
}

async function battleUsesTest(scene) {
  const card = "index.html?token=a&view=card&"
  const readback = () => page.evaluate((k) => host.items[0].metadata[k], key)
  await host(card, "GM", false, scene)
  await click("Assign from armoury")
  await field("Faction / list").selectOption("tp")
  await field("Unit type").selectOption("prophet")
  await click("Add Blessed Icon")
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  const start = await readback()
  await host(card, "PLAYER", start, scene)
  await field("Used · Memento Mori").click()
  await button("Reset uses").waitFor()
  await field("Used · Blessed Icon").click()
  await page.getByText("2 / 2 used").waitFor()
  await click("Add blood")
  await click("Edit loadout")
  await click("Add Trench Knife")
  await click("Save loadout")
  await page.getByText("2 / 2 used").waitFor()
  await fits()
  const raw = await readback()
  assert.equal(raw.state.blood, 1)
  assert.equal(raw.state.used.length, 2)
  await host("index.html?token=a&view=read&", "PLAYER", raw, scene)
  assert.ok(await field("Used · Blessed Icon").isDisabled())
  assert.equal(await button("Reset uses").count(), 0)
  await host(card, "PLAYER", raw, scene)
  await field("Used · Memento Mori").click()
  await page.getByText("1 / 2 used").waitFor()
  await click("Reset uses")
  await click("Cancel")
  await page.getByText("1 / 2 used").waitFor()
  await click("Reset uses")
  await click("Confirm")
  await page.getByText("0 / 2 used").waitFor()
  assert.deepEqual(await readback(), { ...raw, state: { ...start.state, blood: 1 } })
  await page.evaluate(() => (host.deny = true))
  await field("Used · Blessed Icon").click()
  await page.getByText(/Permission denied/).waitFor()
  assert.equal(await field("Used · Blessed Icon").isChecked(), false)
  await host("index.html?view=library&", "PLAYER", false, scene, "pap-test")
  await click("New warband")
  await field("Warband name").fill("Test Force")
  await field("Faction / list").selectOption("pap")
  await field("Force threshold (D)").fill("700")
  await field("Force Glory limit").fill("0")
  await field("Specialist Force · −200 D / +11 G").check()
  assert.match(await text(".lib-summary"), /500 D.*11 G/)
  await click("Recruit model")
  await field("Unit type").selectOption("papc")
  await page
    .locator(".offer")
    .filter({ hasText: "Free at recruitment" })
    .getByRole("button", { name: /Add Supreme/ })
    .click()
  await click("Keep model")
  await page.locator(".roster-limits summary").click()
  assert.match(await text(".roster-limits"), /Crucifix.*1 \/ 1/)
  await fits()
  await click("Save warband")
  await click("Library")
  await page.locator(".lib-entry").filter({ hasText: "Test Force" }).click()
  assert.match(await text(".lib-summary"), /500 D.*11 G/)
  console.log(
    "Battle uses and recruitment passed: reload, permissions, rejection, gear changes, reset, Papal rates, caps",
  )
}
async function privateImport(path) {
  const card = "index.html?token=a&view=card&"
  await page.setViewportSize({ width: 320, height: 680 })
  await host("index.html?view=manager&", "GM")
  await page.locator("input[type=file]").setInputFiles(path)
  await click("Confirm")
  const downloaded = page.waitForEvent("download")
  await click("Export")
  const exported = await (await downloaded).path()
  assert.deepEqual(JSON.parse(readFileSync(exported)), JSON.parse(readFileSync(path)))
  await page.locator("input[type=file]").setInputFiles(exported)
  await click("Confirm")
  await click("Publish")
  await click("Confirm")
  await page.getByText("Published successfully.").waitFor()
  const scene = await page.evaluate(() => host.metadata)
  console.log(
    "Published library using simulated scene metadata, bytes:",
    Buffer.byteLength(JSON.stringify(scene)),
  )
  await fits()
  if (JSON.parse(readFileSync(path)).units.some((u) => u.id === "reddog")) {
    const c = JSON.parse(readFileSync(path))
    if (c.items.some((o) => o.id === "env-moloch")) await goeticTest(scene, c)
    if (c.items.some((o) => o.id === "wis-a7025ec-seal")) await battleUsesTest(scene)
    if (c.name.includes("0.3.5") || c.name.includes("0.3.6")) {
      await host(card, "GM", false, scene)
      await click("Assign from armoury")
      await field("Faction / list").selectOption("na")
      await field("Unit type").selectOption("nap")
      await click("Save loadout")
      const aim = page.locator(".abilities article").filter({ hasText: "Aim ACTION" })
      await aim.locator("summary").click()
      assert.match(await aim.innerText(), /ranged attacks.*NA p.10/i)
      await fits()
    }
    if (c.name.includes("0.3.6")) {
      await host(card, "GM", false, scene)
      await click("Assign from armoury")
      await field("Faction / list").selectOption("tp")
      await field("Unit type").selectOption("shrine")
      await click("Save loadout")
      const wheel = field("Used · Broken on the Wheel")
      const tough = field("Used · TOUGH")
      await wheel.click()
      await page.getByText(/Wheel occupied/).waitFor()
      assert.equal(await tough.count(), 0)
      const armour = page.locator(".stats b").nth(3)
      assert.equal(await armour.textContent(), "0")
      await field("Condition").selectOption("Down")
      await page.waitForFunction(() => document.querySelector(".blood b")?.textContent === "1")
      await field("Condition").selectOption("Out of Action")
      await tough.waitFor()
      assert.equal(await armour.textContent(), "-3")
      assert.equal(await text(".blood b"), "0")
      assert.equal(await field("Condition").inputValue(), "Standing")
      console.log("Wheel passed")
      await host("index.html?view=library&", "PLAYER", false, scene, "starter-user")
      await click("Templates")
      await page.locator(".starters summary").click()
      assert.equal(await page.locator(".starter-choice").count(), 6)
      await fits()
      await page.locator(".starter-choice").filter({ hasText: "The Brass Watch" }).click()
      await click("Confirm")
      await page.getByText(/Private warband created/).waitFor()
      await fits()
    }
    await fireteamTest(scene)
    await host("index.html?view=manager&", "GM", false, scene)
    await page.getByText(/units · .* items/).waitFor()
    if (c.name.includes("0.3.6")) {
      for (const [id, label] of [
        ["na", "New Antioch"],
        ["red", "New Antioch / Red Brigade"],
        ["core", "Core equipment"],
      ])
        assert.equal(
          await field("List")
            .locator('option[value="' + id + '"]')
            .textContent(),
          label,
        )
      if (c.items.length > 100) {
        const offers = page.locator(".offer")
        assert.equal(await offers.count(), 50)
        await click("Show more · 50 of " + c.items.length)
        assert.equal(await offers.count(), 100)
        const last = c.items.at(-1)
        await field("Search").fill(last.name)
        await offers
          .filter({ has: button("Edit " + last.name) })
          .first()
          .waitFor()
        await field("Search").fill("")
        assert.equal(await offers.count(), 50)
      }
      await field("List").selectOption("gre")
      assert.match(await text(".wrap-choice > span"), /Golden Seat of Greed/)
      await fits()
      console.log("Starter warbands and full faction names passed")
    }
  }
  if (JSON.parse(readFileSync(path)).limits?.some((r) => r.list === "bg")) {
    await click("Limits")
    await field("List").selectOption("bg")
    await click("Edit Plague Knights with Lord of Tumours Maximum")
    await page.locator("dialog input").fill("1")
    await click("Confirm")
    await button("Edit Plague Knights with Lord of Tumours Maximum")
      .filter({ hasText: "Maximum 1" })
      .waitFor()
    const changed = page.waitForEvent("download")
    await click("Export")
    const updated = JSON.parse(readFileSync(await (await changed).path()))
    assert.equal(updated.limits.find((r) => r.list === "bg" && r.when === "bglo").max, 1)
    await fits()
    await host("index.html?view=manager&", "PLAYER", false, scene)
    await click("Limits")
    await field("List").selectOption("bg")
    assert.equal(await button("Remove limit").count(), 0)
    await host(card, "GM", false, scene)
    await click("Assign from armoury")
    await field("Faction / list").selectOption("bg")
    await field("Unit type").selectOption("bgk")
    assert.match(await text(".kit-alert"), /Suit of armour/)
    await click("Add Trench Shield")
    assert.match(await text(".selection-limits .over-limit"), /Suit of armour/)
    await click("Add Standard Armour")
    assert.equal(await page.locator(".selection-limits .over-limit").count(), 0)
    await click("Add Knight Companion of the Fly")
    assert.match(await text(".kit-alert"), /Fly bonus/)
    assert.ok(await button("Save loadout").isEnabled())
    await click("Add Fly bonus · Melee")
    assert.equal(await page.locator(".selection-limits .over-limit").count(), 0)
    await fits()
    console.log(
      "List limits passed: GM changes, player read-only, armour, conditional choice, narrow viewport",
    )
  }
  if (
    JSON.parse(readFileSync(path)).items.some((o) => o.name === "Hellfly Host" && o.setMovement)
  ) {
    await host(card, "GM", false, scene)
    await click("Assign from armoury")
    await field("Faction / list").selectOption("bg")
    await field("Unit type").selectOption("bgt")
    await click("Add Hellfly Host")
    assert.equal(await text(".kit-base .stat-line:first-child b"), "6″ Flying")
    await click("Save loadout")
    await button("Edit loadout").waitFor()
    assert.equal(await text('.stats [title="Movement"] b'), "6″ Flying")
    await page.locator(".modifier-notes summary").click()
    assert.match(await text(".modifier-notes"), /Hellfly Host removes Undead Fortitude/)
    await fits()
  }
  await host(card, "GM", false, scene)
  await click("Assign from armoury")
  await field("Faction / list").selectOption("tp")
  await field("Unit type").selectOption("pilgrim")
  await click("Add Zealot Strength")
  await click("Add Pistol")
  await field("Unit type").selectOption("martyr")
  await button("Remove Zealot Strength").waitFor()
  await button("Remove Pistol").waitFor()
  await field("Unit type").selectOption("nun")
  await field("Search").fill("standard armor")
  await click("Add Standard Armour")
  await field("Search").fill("trench shield")
  await click("Add Trench Shield")
  assert.equal(await text(".live-armour"), "Armour −2")
  await field("Search").fill("pistol")
  await click("Add Pistol")
  await click("Add Pistol")
  await page
    .locator(".kit-alert")
    .getByText(/Too many ranged/)
    .waitFor()
  await fits()
  assert.ok(await button("Save loadout").isEnabled())
  await button("Remove Pistol").first().click()
  assert.equal(await page.locator(".kit-alert").count(), 0)
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  assert.equal(await text('.stats [title="Armour"] b'), "−2")
  await page.locator(".armour-detail summary").click()
  assert.match(await text(".armour-detail"), /Trench Shield/)
  await fits()
  await host(card, "GM", false, scene)
  await click("Assign from armoury")
  await field("Faction / list").selectOption("tp")
  await field("Unit type").selectOption("prisoner")
  await fits()
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  const raw = await page.evaluate((key) => host.items[0].metadata[key], key)
  await host(card, "PLAYER", raw, scene)
  await click("Edit loadout")
  await field("Search").fill("Heavy Shotgun")
  await page.locator(".hidden-offers").click()
  const shotguns = button("Add Heavy Shotgun")
  assert.ok((await shotguns.count()) > 0)
  for (const option of await shotguns.all()) assert.ok(await option.isDisabled())
  await field("Show all items").uncheck()
  await field("Search").fill("")
  assert.equal(await button("Add Minenhelm").count(), 0)
  await click("Add Martyrdom Device")
  await click("Add Minenhelm")
  await click("Remove Martyrdom Device")
  assert.ok(await button("Save loadout").isDisabled())
  await click("Add Martyrdom Device")
  await click("Save loadout")
  await button("Edit loadout").waitFor()
  await page.locator(".abilities strong").filter({ hasText: "Minenhelm" }).waitFor()
  await fits()
  assert.equal(await page.evaluate((key) => host.items[0].metadata[key].profile.ducats, key), "55")
  console.log(
    "Full import passed: later player, campaign carryover, prerequisites, cost and narrow viewport",
  )
}
async function terrainTest() {
  const path = "index.html?view=battle&"
  const card = "index.html?view=terrain&target=a&"
  const tk = key.replace("/unit", "/terrain")
  const lk = tk + "-library"
  const asset = async (piece) =>
    page.evaluate(
      ({ tk, piece }) => {
        const t = host.items[0]
        t.layer = "PROP"
        t.name = "Chapel A"
        if (piece) t.metadata[tk] = piece
        emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
      },
      { tk, piece },
    )
  const shot = async (label) => {
    if (process.env.TERRAIN_CAPTURE) {
      await page.evaluate(async () => document.fonts.ready)
      await page.mouse.move(2, 2)
      await page.screenshot({
        path: process.env.TERRAIN_CAPTURE + "/terrain-" + label + "-0.6.3.png",
      })
    }
  }
  await page.setViewportSize({ width: 320, height: 680 })
  await host(path, "GM", false)
  await click("Terrain")
  await click("New profile")
  await field("Name").fill("Test trench")
  await click("Battle")
  await click("Terrain")
  assert.equal(await field("Name").inputValue(), "Test trench")
  const typeMeasure = async (label, text) => {
    const input = field(label)
    await input.fill("")
    await input.pressSequentially(text)
    assert.equal(await input.inputValue(), text)
  }
  await typeMeasure("Length (″)", "2.75")
  await typeMeasure("Width (″)", "0.25")
  await typeMeasure("Min A", "-2,5")
  await typeMeasure("Default A", "-1.33")
  await click("Save profile")
  assert.equal(await page.evaluate((k) => !!host.metadata[k], lk), false)
  await typeMeasure("Default A", "-1.25")
  await click("Add measurement")
  await field("Label B").fill("Wall")
  await typeMeasure("Max B", "3,25")
  await fits()
  await click("Save profile")
  await page.locator(".tr-box summary").filter({ hasText: "Test trench" }).waitFor()
  const download = page.waitForEvent("download")
  await click("Export")
  const file = await (await download).path()
  const saved = JSON.parse(readFileSync(file))
  assert.equal(saved.profiles[0].length, 2.75)
  assert.equal(saved.profiles[0].width, 0.25)
  assert.equal(saved.profiles[0].points[0].value, -1.25)
  assert.equal(saved.profiles[0].points[0].min, -2.5)
  assert.equal(saved.profiles[0].points[1].max, 3.25)
  await field("Import terrain JSON").setInputFiles(file)
  await click("Confirm")
  await page.setViewportSize({ width: 525, height: 720 })
  await field("Import terrain JSON").setInputFiles("examples/Terrain-Examples-0.6.2.json")
  await click("Confirm")
  await page
    .getByText(/Ruined chapel/)
    .first()
    .waitFor()
  await shot("library")
  const data = await page.evaluate(() => host.metadata)
  await host(card, "GM", false, data)
  await asset()
  await field("Terrain profile").selectOption("ruined-chapel")
  await field("Availability").selectOption("Available")
  await click("Increase A (″)")
  await page.getByLabel("Resize PNG", { exact: false }).check()
  await click("Save terrain")
  await button("Unlink").waitFor()
  const t = await page.evaluate(() => host.items[0])
  assert.deepEqual(t.scale, { x: 6, y: 4 })
  assert.equal(t.metadata.external, "keep")
  const piece = t.metadata[tk]
  assert.equal(piece.values.A, 3.25)
  assert.equal(piece.status, "Available")
  await shot("card")
  await typeMeasure("A (″)", "3,")
  await click("Save terrain")
  await page.getByRole("alert").filter({ hasText: "0.25" }).waitFor()
  assert.equal(await page.evaluate((k) => host.items[0].metadata[k].values.A, tk), 3.25)
  await typeMeasure("A (″)", "2,75")
  await page.evaluate(() => (host.deny = true))
  await click("Save terrain")
  await page.getByRole("alert").filter({ hasText: "Permission denied" }).waitFor()
  assert.equal(await page.evaluate((k) => host.items[0].metadata[k].values.A, tk), 3.25)
  assert.equal(await field("A (″)").inputValue(), "2,75")
  await page.evaluate(() => (host.deny = false))
  await click("Save terrain")
  await button("Unlink").waitFor()
  assert.equal(await page.evaluate((k) => host.items[0].metadata[k].values.A, tk), 2.75)
  await page.setViewportSize({ width: 320, height: 680 })
  await fits()
  await host(card, "PLAYER", false, data)
  await asset(piece)
  await page.getByText("3.25″").waitFor()
  assert.equal(await page.locator("input").count(), 0)
  await fits()
  await host(path, "PLAYER", false, data)
  await asset(piece)
  await click("Terrain")
  assert.equal(await button("New profile").count(), 0)
  await field("My terrain overlays").selectOption("Selected")
  await click("Props · 1")
  await page.locator(".tr-row").click()
  await page.getByText("3.25″").waitFor()
  await fits()
  await host("background.html?", "PLAYER", false, data)
  await asset(piece)
  await page.waitForFunction(() => host.local.length === 1)
  assert.match(await page.evaluate(() => host.local[0].text.plainText), /A 3.25″/)
  await page.evaluate(() => emit("PLAYER_EVENT_CHANGE", { player: { selection: [] } }))
  await page.waitForFunction(() => host.local.length === 0)
  await page.evaluate(() => emit("PLAYER_EVENT_CHANGE", { player: { selection: ["a"] } }))
  await page.waitForFunction(() => host.local.length === 1)
  await page.evaluate(() => {
    host.items[0].visible = false
    emit("SCENE_ITEMS_EVENT_CHANGE", { items: host.items })
  })
  await page.waitForFunction(() => !host.local.length)
  await page.evaluate(() =>
    localStorage.removeItem("io.github.masternoiza.skirmish/terrain-display"),
  )
  console.log("Terrain passed: library, limits, files, scale, card permissions and overlays")
}
try {
  await demo()
  await sdk()
  await battleTest()
  await terrainTest()
  await (await import("./multiplayer.mjs")).multiplayer(browser, origin)
  if (process.env.ARMOURY_FILE) await privateImport(process.env.ARMOURY_FILE)
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(errors, (await text("body")).slice(0, 1200))
  throw error
} finally {
  await browser.close()
  server.httpServer.close()
}
