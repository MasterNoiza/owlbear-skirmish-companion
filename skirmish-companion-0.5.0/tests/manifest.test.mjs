import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"

test("Owlbear manifest paths resolve when prefixed with the server origin", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"))
  const origin = "http://localhost:5173"
  for (const path of [
    manifest.background_url,
    manifest.action.popover,
    manifest.icon,
    manifest.action.icon,
  ]) {
    const url = new URL(origin + path)
    assert.equal(url.origin, origin)
    assert.equal(url.pathname, path)
    assert.ok(existsSync("." + path) || existsSync("public" + path), path)
  }
})
