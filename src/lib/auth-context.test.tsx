import React from "react"
import { Text } from "react-native"
import { act } from "react-test-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const api = vi.hoisted(() => ({
  readStoredSession: vi.fn(),
  finishPendingSignOut: vi.fn(async () => true),
  getToken: vi.fn(async () => null),
  clearToken: vi.fn(async () => {}),
  onAuthExpired: vi.fn(() => () => {}),
}))
const clearPreferences = vi.hoisted(() => vi.fn(async () => {}))
vi.mock("./api", () => api)
vi.mock("./clinical-preferences-mobile", () => ({ clearMobileClinicalPreferences: clearPreferences }))
vi.mock("./clinical-sync-kv", () => ({ setClinicalSyncOwner: vi.fn() }))
vi.mock("./local-case-store", () => ({ setLocalCaseStoreOwner: vi.fn() }))
vi.mock("./quick-login", () => ({ quickLoginRequest: vi.fn() }))
vi.mock("./tablet-activity", () => ({ clearTabletActivity: vi.fn() }))

import { AuthProvider, useAuth } from "./auth-context"

let auth: ReturnType<typeof useAuth>
function Probe() {
  auth = useAuth()
  return <Text>{auth.state}</Text>
}
const start = async () => {
  render(<AuthProvider><Probe /></AuthProvider>)
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
}

describe("opening the app while the server does not answer (10.18.0)", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    api.finishPendingSignOut.mockResolvedValue(true)
  })
  afterEach(() => { vi.useRealTimers() })

  it("waits, clears nothing, and goes on by itself when the server is back", async () => {
    api.readStoredSession.mockResolvedValueOnce({ status: "unreachable" }).mockResolvedValue({ status: "authenticated", accountId: "a1" })
    await start()
    expect(auth.state).toBe("unreachable")
    expect(clearPreferences).not.toHaveBeenCalled()
    expect(api.clearToken).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(4_000) })
    expect(auth.state).toBe("authenticated")
    expect(auth.accountId).toBe("a1")
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000) })
    expect(api.readStoredSession).toHaveBeenCalledTimes(2)
  })

  it("asks at once on the button, and shows the login screen when the session turns out to be over", async () => {
    api.readStoredSession.mockResolvedValueOnce({ status: "unreachable" }).mockResolvedValue({ status: "signed-out" })
    await start()
    await act(async () => { auth.retrySession(); await vi.advanceTimersByTimeAsync(0) })
    expect(auth.state).toBe("unauthenticated")
  })

  it("stays on the login screen while an unfinished sign-out cannot be confirmed", async () => {
    api.finishPendingSignOut.mockResolvedValue(false)
    await start()
    expect(auth.state).toBe("unauthenticated")
    expect(api.readStoredSession).not.toHaveBeenCalled()
  })
})
