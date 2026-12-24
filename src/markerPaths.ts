import { buildPath, Command, type PathCommand, type Image } from "@owlbear-rodeo/sdk"
import { h, render } from "preact"
import { markerIcons } from "./markerIcons.ts"
type Counter = keyof typeof markerIcons

// Trace each Lucide stroke once in its 24-unit viewBox. Owlbear paths stay local
// and use the exact same icon source as the unit card, without image URLs.
const paths = new Map<Counter, PathCommand[]>()
function commandsFor(marker: Counter) {
  const cached = paths.get(marker)
  if (cached) return cached
  const root = document.createElement("div")
  root.style.cssText = "visibility:hidden;position:absolute;pointer-events:none"
  document.body.appendChild(root)
  const commands: PathCommand[] = []
  try {
    render(h(markerIcons[marker], { size: 24 }), root)
    for (const stroke of root.querySelectorAll<SVGGeometryElement>("path,circle")) {
      const length = stroke.getTotalLength()
      const steps = Math.max(1, Math.ceil(length))
      for (let i = 0; i <= steps; i++) {
        const p = stroke.getPointAtLength((i * length) / steps)
        commands.push([i ? Command.LINE : Command.MOVE, p.x - 12, p.y - 12])
      }
    }
  } finally {
    render(null, root)
    root.remove()
  }
  if (!commands.length) throw Error("No marker geometry")
  paths.set(marker, commands)
  return commands
}

const plate: PathCommand[] = [
  [Command.MOVE, -6, -10],
  [Command.LINE, 10, -10],
  [Command.LINE, 10, 10],
  [Command.LINE, -6, 10],
  [Command.QUAD, -10, 10, -10, 6],
  [Command.LINE, -10, -6],
  [Command.QUAD, -10, -10, -6, -10],
  [Command.CLOSE],
]

export function markerPaths(
  item: Image,
  marker: Counter,
  color: string,
  x: number,
  y: number,
  zoom: number,
  overlay: string,
) {
  const base = (part: string, scale: number, depth: number) =>
    buildPath()
      .name("Skirmish " + marker)
      .layer("ATTACHMENT")
      .position({ x, y })
      .scale({ x: scale / zoom, y: scale / zoom })
      .zIndex((item.zIndex ?? 0) + depth)
      .disableAutoZIndex(true)
      .attachedTo(item.id)
      .disableAttachmentBehavior(["ROTATION", "SCALE", "COPY"])
      .locked(true)
      .disableHit(true)
      .metadata({ [overlay]: item.id + "/" + marker + "/" + part })
  return [
    base("plate", 1, 1).commands(plate).fillColor(color).strokeOpacity(0).build(),
    base("icon", 17 / 24, 2)
      .commands(commandsFor(marker))
      .fillOpacity(0)
      .strokeColor("#ffffff")
      .strokeWidth(2.2)
      .build(),
  ]
}
