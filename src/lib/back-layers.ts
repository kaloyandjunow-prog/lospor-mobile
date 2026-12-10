import { useEffect, useRef, useState } from "react"
import * as ReactNative from "react-native"

/**
 * The phone's Back button, app-wide (10.13.0): a popup or a submenu that is open is closed by Back before Back leaves
 * the screen. Submenus (Settings → a category) and popups (sheets, pickers, menus) are drawn inside one screen, so the
 * browser's history did not know them and Back went straight to the previous screen, usually the dashboard.
 *
 * Each open popup is a layer. On the web every layer adds a history entry on the same address (carrying the router's
 * own entry id), so Back lands on the entry below it; this module takes that Back before the router sees it and closes
 * the top layer. A layer closed by its own ✕ takes its entry away again. On a native build the hardware Back closes the
 * top layer the same way.
 */

type Layer = { close: () => void }

/** The browser parts this needs, so a test can give its own. */
export type BackLayerWindow = {
  history: { state: unknown; pushState: (state: unknown, title: string) => void; go: (delta: number) => void }
  addEventListener: (type: "popstate", listener: (event: { stopImmediatePropagation: () => void }) => void, capture: boolean) => void
}

const STATE_KEY = "losporLayer"

export function createBackLayers(win: BackLayerWindow | null, defer: (run: () => void) => void = run => { setTimeout(run, 0) }) {
  const layers: Layer[] = []
  /** Our history entries above the router's entry. */
  let depth = 0
  /** The router's entry id the layers were opened on. */
  let baseId: unknown = undefined
  /** Our own `history.go` calls, whose popstate is ours alone. */
  let ownPops = 0

  const stateOf = (state: unknown) => (state && typeof state === "object" ? state as Record<string, unknown> : {})
  const depthOf = (state: unknown) => {
    const value = stateOf(state)[STATE_KEY]
    return typeof value === "number" ? value : 0
  }

  if (win) {
    // Capture, so it runs before the router's own listener and can keep a Back meant for a popup from it.
    win.addEventListener("popstate", event => {
      if (ownPops > 0) {
        ownPops -= 1
        event.stopImmediatePropagation()
        return
      }
      const state = win.history.state
      const at = depthOf(state)
      if (depth > 0 && at < depth && stateOf(state).id === baseId) {
        event.stopImmediatePropagation()
        let closing = depth - at
        depth = at
        while (closing > 0 && layers.length > 0) {
          closing -= 1
          layers.pop()!.close()
        }
        return
      }
      // A Back or Forward between screens: the router's. Entries of ours left behind count no more.
      if (at === 0) depth = 0
    }, true)
  }

  /**
   * Takes away the history entries of layers closed by their own ✕, when they are still the newest entries. A tick
   * later, so a choice in a popup that opens another screen has written that screen first and is left alone.
   */
  const settleHistory = () => {
    if (!win) return
    defer(settle)
  }
  const settle = () => {
    if (!win || depth <= layers.length) return
    if (depthOf(win.history.state) !== depth) {
      // The router went to another screen meanwhile: its entry is newest, ours are left behind and count no more.
      depth = Math.min(depth, layers.length)
      if (layers.length === 0) depth = 0
      return
    }
    const delta = depth - layers.length
    depth = layers.length
    ownPops += 1
    win.history.go(-delta)
  }

  return {
    /** Opens a layer; `close` is called when Back is pressed while it is the top one. */
    open(close: () => void): Layer {
      const layer: Layer = { close }
      layers.push(layer)
      if (win) {
        const state = stateOf(win.history.state)
        if (depth === 0) baseId = state.id
        depth += 1
        win.history.pushState({ ...state, [STATE_KEY]: depth }, "")
      }
      return layer
    },
    /** The layer closed by itself (✕, a choice, leaving the screen). */
    remove(layer: Layer) {
      const index = layers.indexOf(layer)
      if (index < 0) return
      layers.splice(index, 1)
      settleHistory()
    },
    /** A native hardware Back: closes the top layer. True when one was closed. */
    back(): boolean {
      const top = layers.pop()
      if (!top) return false
      if (win && depth > layers.length) { depth -= 1; ownPops += 1; win.history.go(-1) }
      top.close()
      return true
    },
    get count() { return layers.length },
  }
}

/** The platform, or null where React Native is only partly there (a test's stand-in). */
function platformOS(): string | null {
  try { return ReactNative.Platform.OS } catch { return null }
}
const os = platformOS()
const browser = os === "web" && typeof window !== "undefined" ? (window as unknown as BackLayerWindow) : null
export const backLayers = createBackLayers(browser)

if (os === "android" || os === "ios") {
  try { ReactNative.BackHandler.addEventListener("hardwareBackPress", () => backLayers.back()) } catch { /* no hardware Back here */ }
}

/**
 * While `open`, Back calls `onBack` (which should close the popup) instead of leaving the screen. A popup that stays
 * open after `onBack` (it asked something first) is armed again.
 */
export function useBackLayer(open: boolean, onBack: (() => void) | undefined) {
  const onBackRef = useRef(onBack)
  useEffect(() => { onBackRef.current = onBack })
  const [armed, setArmed] = useState(0)
  const active = open && !!onBack
  useEffect(() => {
    if (!active) return
    let backed = false
    const layer = backLayers.open(() => {
      backed = true
      onBackRef.current?.()
      setArmed(count => count + 1)
    })
    return () => { if (!backed) backLayers.remove(layer) }
  }, [active, armed])
}
