import { describe, expect, it, vi } from "vitest"

vi.mock("react-native", () => ({ Platform: { OS: "node" }, BackHandler: { addEventListener: vi.fn() } }))

import { createBackLayers, type BackLayerWindow } from "./back-layers"

/** A browser history: entries, the current index, and popstate listeners called the way a browser calls them. */
function fakeBrowser() {
  const entries: unknown[] = [{ id: "router-1" }]
  let index = 0
  const listeners: Array<(event: { stopImmediatePropagation: () => void }) => void> = []
  /** What the router would have seen: popstates our listener let through. */
  const routerSaw: unknown[] = []
  const pop = () => {
    let stopped = false
    for (const listener of listeners) listener({ stopImmediatePropagation: () => { stopped = true } })
    if (!stopped) routerSaw.push(entries[index])
  }
  const win: BackLayerWindow = {
    history: {
      get state() { return entries[index] },
      pushState(state: unknown) { entries.splice(index + 1); entries.push(state); index += 1 },
      go(delta: number) { index = Math.max(0, index + delta); pop() },
    },
    addEventListener: (_type, listener) => { listeners.push(listener) },
  }
  return {
    win,
    back: () => win.history.go(-1),
    routerPush: (id: string) => win.history.pushState({ id }, ""),
    get entries() { return entries },
    get index() { return index },
    routerSaw,
  }
}

const now = (run: () => void) => run()

describe("Back closes the open popup before it leaves the screen", () => {
  it("closes the top popup, then the one under it, and only then lets Back reach the router", () => {
    const browser = fakeBrowser()
    const layers = createBackLayers(browser.win, now)
    const closed: string[] = []
    layers.open(() => closed.push("settings category"))
    layers.open(() => closed.push("picker"))
    browser.back()
    expect(closed).toEqual(["picker"])
    browser.back()
    expect(closed).toEqual(["picker", "settings category"])
    expect(browser.routerSaw).toEqual([])
    browser.back()
    expect(browser.routerSaw).toHaveLength(1)
  })

  it("a popup closed by its own ✕ takes its history entry away, so the next Back leaves the screen", () => {
    const browser = fakeBrowser()
    const layers = createBackLayers(browser.win, now)
    const layer = layers.open(() => {})
    expect(browser.index).toBe(1)
    layers.remove(layer)
    expect(browser.index).toBe(0)
    expect(browser.routerSaw).toEqual([])
  })

  it("leaves the router's new screen alone when a choice in a popup opened it", () => {
    const browser = fakeBrowser()
    const layers = createBackLayers(browser.win, now)
    const layer = layers.open(() => {})
    browser.routerPush("router-2")
    layers.remove(layer)
    expect(browser.entries[browser.index]).toEqual({ id: "router-2" })
    // Back from the new screen goes to the router.
    browser.back()
    expect(browser.routerSaw).toHaveLength(1)
  })

  it("on a native build, the hardware Back closes the top popup and says it did", () => {
    const layers = createBackLayers(null, now)
    const close = vi.fn()
    layers.open(close)
    expect(layers.back()).toBe(true)
    expect(close).toHaveBeenCalledTimes(1)
    expect(layers.back()).toBe(false)
  })
})
