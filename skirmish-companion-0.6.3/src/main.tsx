import { TerrainCard } from "./terrain-view.tsx"
import { BattleManager } from "./battle-view.tsx"
import "./battle.css"
import { registerOpen } from "./windows.ts"
import { restoreWindow } from "./move.tsx"
import { Library } from "./library.tsx"
import { render } from "preact"
import OBR from "@owlbear-rodeo/sdk"
import { watch } from "./owl.ts"
import { Panel, Sheet } from "./sheet.tsx"
import "@fontsource/barlow-condensed/latin-600.css"
import "@fontsource/ibm-plex-sans/latin-400.css"
import "@fontsource/ibm-plex-sans/latin-600.css"
import "./style.css"
import "./armoury.css"
import "./library.css"
import { Manager } from "./manager.tsx"
import { ns } from "./model.ts"

const root = document.getElementById("app")!
const args = new URLSearchParams(location.search)
const token = args.get("token")
const view = args.get("view")
const notice = (message: string) => render(<p class="notice">{message}</p>, root)
if (OBR.isAvailable) {
  notice("Connecting to Owlbear…")
  OBR.onReady(() => {
    restoreWindow()
    if (view === "library" || view === "manager" || view === "battle") registerOpen(view)
    if (view === "battle") render(<BattleManager />, root)
    else if (view === "terrain" && args.get("target"))
      render(<TerrainCard target={args.get("target")!} />, root)
    else if (view === "library")
      render(
        <Library
          target={args.get("target") ?? undefined}
          close={() => void OBR.popover.close(ns + "/library")}
        />,
        root,
      )
    else if (view === "manager")
      render(<Manager close={() => void OBR.popover.close(ns + "/manager")} />, root)
    else if (token)
      watch(
        token,
        view === "card" || view === "controls",
        (session) => render(<Sheet session={session} />, root),
        notice,
      )
    else render(<Panel />, root)
  })
} else if (token || window.parent !== window) {
  notice("Open the extension in Owlbear Rodeo.")
} else {
  void import("./demo.tsx").then(({ Demo }) => render(<Demo />, root))
}
