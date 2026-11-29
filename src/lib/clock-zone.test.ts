import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("expo-secure-store", () => ({ getItemAsync: vi.fn(), setItemAsync: vi.fn(), deleteItemAsync: vi.fn() }))
vi.mock("./api", () => ({ apiFetch: vi.fn() }))

import { deploymentClockZone } from "@lospor/core/clinical-zone"
import { initClockZone, resetClockZoneForTests } from "./clock-zone"

function memory(initial: string | null = null) {
  let value = initial
  return { get: async () => value, set: async (zone: string | null) => { value = zone }, read: () => value }
}
const answer = (body: unknown, ok = true) => () => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response)

describe("the phone's clinical time zone (10.9.0)", () => {
  afterEach(() => resetClockZoneForTests())

  it("takes the hospital's zone from the deployment and keeps it for the next start", async () => {
    const store = memory()
    await initClockZone(answer({ clock: { zone: "Europe/Sofia" } }), store)
    expect(deploymentClockZone()).toBe("Europe/Sofia")
    expect(store.read()).toBe("Europe/Sofia")
  })

  it("starts on the remembered zone without a network", async () => {
    await initClockZone(() => Promise.reject(new Error("offline")), memory("Europe/Sofia"))
    expect(deploymentClockZone()).toBe("Europe/Sofia")
  })

  it("forgets a zone the deployment no longer declares (serverless)", async () => {
    const store = memory("Europe/Sofia")
    await initClockZone(answer({ clock: { zone: null } }), store)
    expect(deploymentClockZone()).toBeNull()
    expect(store.read()).toBeNull()
  })
})

describe("a first answer missed on the phone (10.9.0)", () => {
  afterEach(() => resetClockZoneForTests())

  it("is asked for again, and once answered it is not asked again", async () => {
    let calls = 0
    const flaky = () => { calls += 1; return calls === 1 ? Promise.reject(new Error("unreachable")) : Promise.resolve({ ok: true, json: () => Promise.resolve({ clock: { zone: "Europe/Sofia" } }) } as Response) }
    const store = memory()
    await initClockZone(flaky, store)
    expect(deploymentClockZone()).toBeNull()
    await initClockZone(flaky, store)
    expect(deploymentClockZone()).toBe("Europe/Sofia")
    await initClockZone(flaky, store)
    expect(calls).toBe(2)
  })
})
