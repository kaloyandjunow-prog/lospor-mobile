import { beforeEach, describe, expect, it, vi } from "vitest"
import { Platform } from "react-native"

const secureStore = vi.hoisted(() => ({
  setItemAsync: vi.fn(),
  getItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}))
vi.mock("expo-secure-store", () => secureStore)
vi.mock("./local-clinical-cache", () => ({ clearLocalClinicalCache: vi.fn(async () => {}) }))

// Quick login (2026-12-11): an idle sign-out on a registered tablet that could not reach the server.
describe("idle sign-out in the browser app", () => {
  let store: Map<string, string>
  beforeEach(() => {
    ;(Platform as { OS: string }).OS = "web"
    vi.resetModules()
    vi.clearAllMocks()
    store = new Map()
    secureStore.getItemAsync.mockImplementation(async (key: string) => store.get(key) ?? null)
    secureStore.setItemAsync.mockImplementation(async (key: string, value: string) => { store.set(key, value) })
    secureStore.deleteItemAsync.mockImplementation(async (key: string) => { store.delete(key) })
  })

  it("remembers a sign-out the server did not confirm, and finishes it before any session is restored", async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError("offline")) as unknown as typeof fetch
    const { endSessionKeepingLocalData, finishPendingSignOut } = await import("./api")
    await endSessionKeepingLocalData()
    expect(store.has("lospor_signout_pending")).toBe(true)

    // Still offline after a reload: the app must stay on the login screen.
    await expect(finishPendingSignOut()).resolves.toBe(false)
    expect(store.has("lospor_signout_pending")).toBe(true)

    // Back online: the server ends the session and the reminder goes.
    global.fetch = vi.fn().mockResolvedValue({ ok: true } as Response) as unknown as typeof fetch
    await expect(finishPendingSignOut()).resolves.toBe(true)
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("auth/session"), expect.objectContaining({ method: "DELETE" }))
    expect(store.has("lospor_signout_pending")).toBe(false)
  })

  it("does not wait for ever on a connection that goes nowhere", async () => {
    vi.useFakeTimers()
    try {
      store.set("lospor_signout_pending", "1")
      global.fetch = vi.fn((_url: unknown, init?: RequestInit) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))
      })) as unknown as typeof fetch
      const { finishPendingSignOut } = await import("./api")
      const done = finishPendingSignOut()
      await vi.advanceTimersByTimeAsync(5_100)
      await expect(done).resolves.toBe(false) // the login screen shows
    } finally { vi.useRealTimers() }
  })

  it("leaves nothing pending when the server confirmed, and a new sign-in cancels an old reminder", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true } as Response) as unknown as typeof fetch
    const { endSessionKeepingLocalData, finishPendingSignOut, noteSessionEstablished } = await import("./api")
    await endSessionKeepingLocalData()
    expect(store.has("lospor_signout_pending")).toBe(false)
    await expect(finishPendingSignOut()).resolves.toBe(true)

    store.set("lospor_signout_pending", "1")
    await noteSessionEstablished() // someone signed in again: the old cookie is gone
    await expect(finishPendingSignOut()).resolves.toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1) // no second DELETE that would end the new person's session
  })
})

describe("the tablet's stored secret", () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  it("asks again after a read that failed, instead of remembering 'not registered'", async () => {
    secureStore.getItemAsync.mockRejectedValueOnce(new Error("keystore locked")).mockResolvedValue("secret-value")
    const { getTabletSecret } = await import("./tablet-secret")
    await expect(getTabletSecret()).resolves.toBeNull()
    await expect(getTabletSecret()).resolves.toBe("secret-value")
  })
})

describe("idle sign-out in the native app", () => {
  let store: Map<string, string>
  beforeEach(() => {
    ;(Platform as { OS: string }).OS = "ios"
    vi.resetModules()
    vi.clearAllMocks()
    store = new Map([["lospor_access_token", "tok-1"]])
    secureStore.getItemAsync.mockImplementation(async (key: string) => store.get(key) ?? null)
    secureStore.setItemAsync.mockImplementation(async (key: string, value: string) => { store.set(key, value) })
    secureStore.deleteItemAsync.mockImplementation(async (key: string) => { store.delete(key) })
  })

  it("keeps the token to revoke when the server could not be told, and revokes it once it can", async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError("offline")) as unknown as typeof fetch
    const { endSessionKeepingLocalData, revokePendingToken } = await import("./api")
    await endSessionKeepingLocalData()
    expect(store.get("lospor_revoke_pending")).toBe("tok-1")
    expect(store.has("lospor_access_token")).toBe(false)

    global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 } as Response) as unknown as typeof fetch
    await revokePendingToken()
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("auth/logout"), expect.objectContaining({ headers: { Authorization: "Bearer tok-1" } }))
    expect(store.has("lospor_revoke_pending")).toBe(false)
  })

  it("keeps nothing when the server confirmed or already considers the session ended", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401 } as Response) as unknown as typeof fetch
    const { endSessionKeepingLocalData } = await import("./api")
    await endSessionKeepingLocalData()
    expect(store.has("lospor_revoke_pending")).toBe(false)
  })
})
