import OBR from "@owlbear-rodeo/sdk"
import { useEffect, useState } from "preact/hooks"
import { catalogByteLimit, check, checkCatalogSize, empty, parseCatalog, validate, type Published, type Catalog } from "./armoury.ts"
import { ns } from "./model.ts"

export const catalogKey = ns + "/armoury"
const initial = { revision: "", catalog: empty }
const localEvent = "catalog-saved"
// Keep the full shared library small. Imports and exports stay readable JSON.
async function pack(book: Published) {
  if (typeof CompressionStream === "undefined") return book
  const stream = new Blob([JSON.stringify(book.catalog)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  let binary = ""
  for (const b of bytes) binary += String.fromCharCode(b)
  return { revision: book.revision, gzip: btoa(binary) }
}
async function decode(value: unknown) {
  if (value === undefined || value === null) return initial
  const data = value as Published & { gzip?: string }
  check(typeof data.revision === "string" && data.revision, "Cannot read the published catalogue.")
  if (typeof data.gzip === "string") {
    const bytes = Uint8Array.from(atob(data.gzip), (x) => x.charCodeAt(0))
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader()
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let size = 0
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      size += chunk.value.byteLength
      if (size > catalogByteLimit) {
        await reader.cancel()
        throw Error("Published catalogue too large.")
      }
      chunks.push(chunk.value)
    }
    return { revision: data.revision, catalog: parseCatalog(await new Blob(chunks).text()) }
  }
  return { revision: data.revision, catalog: validate(data.catalog) }
}
// Fold concurrent reads in a single frame into one request, never cache a scene snapshot.
let reading: ReturnType<typeof OBR.scene.getMetadata> | undefined
export function sceneData() {
  if (!reading)
    reading = OBR.scene.getMetadata().finally(() => {
      reading = undefined
    })
  return reading
}
let cached: { revision: string; gzip: string; promise: Promise<Published> } | undefined
export function bookFrom(metadata: Record<string, unknown>) {
  const value = metadata[catalogKey] as (Published & { gzip?: string }) | undefined
  if (!value?.gzip) return decode(value)
  if (cached?.revision === value.revision && cached.gzip === value.gzip) return cached.promise
  const promise = decode(value)
  cached = { revision: value.revision, gzip: value.gzip, promise }
  return promise
}
export async function fetchBook(demo = false): Promise<Published> {
  if (demo) return decode(JSON.parse(localStorage.getItem(catalogKey) ?? "null"))
  const [ready, data] = await Promise.all([OBR.scene.isReady(), sceneData()])
  check(ready, "Open a scene to use the armoury.")
  return bookFrom(data)
}
export async function publish(catalog: Catalog, previous: string, demo: boolean) {
  validate(catalog)
  checkCatalogSize(JSON.stringify(catalog))
  const book = { catalog, revision: crypto.randomUUID() }
  const stored = demo ? book : await pack(book)
  const current = await fetchBook(demo)
  check(current.revision === previous, "Armoury changed. Reload before publishing.")
  if (demo) {
    localStorage.setItem(catalogKey, JSON.stringify(book))
    window.dispatchEvent(new Event(localEvent))
  } else {
    check((await OBR.player.getRole()) === "GM", "Only the GM may publish.")
    await OBR.scene.setMetadata({ [catalogKey]: stored })
  }
  check(
    (await fetchBook(demo)).revision === book.revision,
    "Could not confirm publication. Check the scene and permissions.",
  )
  return book
}
export function useBook(demo: boolean) {
  const [book, setBook] = useState<Published>(initial)
  const [error, setError] = useState("")
  useEffect(() => {
    let seq = 0
    function load(data?: Record<string, unknown>) {
      const n = ++seq
      void (data ? bookFrom(data) : fetchBook(demo))
        .then((b) => {
          if (n === seq) {
            setBook((prev) => (prev.revision === b.revision ? prev : b))
            setError("")
          }
        })
        .catch((e) => {
          if (n === seq) {
            setBook(initial)
            setError(String(e))
          }
        })
    }
    const off = demo ? [] : [OBR.scene.onMetadataChange(load), OBR.scene.onReadyChange(() => load())]
    const refresh = () => load()
    const storage = (e: StorageEvent) => {
      if (!e.key || e.key === catalogKey) load()
    }
    if (demo) {
      window.addEventListener(localEvent, refresh)
      window.addEventListener("storage", storage)
    }
    load()
    return () => {
      seq++
      for (const f of off) f()
      window.removeEventListener(localEvent, refresh)
      window.removeEventListener("storage", storage)
    }
  }, [demo])
  return { book, error }
}
