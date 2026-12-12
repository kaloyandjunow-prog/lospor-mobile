import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("./tablet-secret", () => ({ getTabletSecret: async () => "secret", setTabletSecret: async () => {}, tabletHeaders: async () => ({}) }))
vi.mock("./api", () => ({ IS_WEB_SESSION: false, apiUrl: (path: string) => `https://x${path}` }))

afterEach(() => { vi.unstubAllGlobals() })

describe("asking the server about this tablet", () => {
  it("answers null when the server cannot be reached, so an idle limit is not lost", async () => {
    const { fetchTabletViewOrNull, fetchTabletView } = await import("./quick-login")
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline") }))
    expect(await fetchTabletViewOrNull()).toBeNull()
    expect((await fetchTabletView()).available).toBe(false)
  })
  it("answers null on a server error and the view on a good answer", async () => {
    const { fetchTabletViewOrNull } = await import("./quick-login")
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({}) })))
    expect(await fetchTabletViewOrNull()).toBeNull()
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ enabled: true, available: true, idleLogoutMinutes: 15, people: [] }) })))
    expect((await fetchTabletViewOrNull())?.idleLogoutMinutes).toBe(15)
  })
})
