import React from "react"
import { act } from "react-test-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const apiFetch = vi.fn()
vi.mock("@/lib/api", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }))
vi.mock("@/lib/use-case-lock", () => ({ getDeviceId: () => Promise.resolve("device-1") }))

import { render } from "@/test/render"
import { onCaseActivityFreshFields, useCaseActivityStore, useOnCaseActivityFreshEntries, useReportCaseSection, type CaseActivitySnapshot } from "./case-activity-store"

const json = (body: unknown) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
const at = (seconds: number) => new Date(Date.UTC(2026, 11, 12, 8, 0, seconds)).toISOString()

let latest: CaseActivitySnapshot | null = null
const onFresh = vi.fn()
function Reader({ caseId, section }: { caseId: string; section?: `preop:${string}` }) {
  latest = useCaseActivityStore(caseId)
  useOnCaseActivityFreshEntries(caseId, onFresh)
  useReportCaseSection(caseId, section ?? null)
  return null
}

const flush = async () => { await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }) }

describe("one case's presence and editing cues", () => {
  let activityAnswers: unknown[] = []
  let presenceAnswer: unknown = { people: [], screens: 1 }

  beforeEach(() => {
    vi.useFakeTimers()
    latest = null
    onFresh.mockReset()
    activityAnswers = []
    apiFetch.mockReset()
    apiFetch.mockImplementation((path: string, init?: { method?: string }) => {
      if (path.includes("/presence")) return init?.method === "DELETE" ? json({ left: true }) : json(presenceAnswer)
      return json(activityAnswers.shift() ?? { enabled: true, unchanged: true, latestAt: null })
    })
  })
  afterEach(() => { vi.useRealTimers() })

  it("shares one heartbeat between every reader of the case and says where the screen is", async () => {
    presenceAnswer = { people: [{ name: "Мария", you: true }], screens: 1 }
    let tree!: ReturnType<typeof render>
    await act(async () => {
      tree = render(<><Reader caseId="c1" section="preop:airway" /><Reader caseId="c1" /></>)
    })
    await flush()
    const posts = apiFetch.mock.calls.filter(([path, init]) => String(path).includes("/presence") && init?.method === "POST")
    expect(posts.length).toBeGreaterThanOrEqual(1)
    expect(JSON.parse(posts[posts.length - 1][1].body)).toEqual({ deviceId: "device-1", section: "preop:airway" })
    // Off (no `activity` in the answer): the case is never asked who changed what.
    expect(apiFetch.mock.calls.some(([path]) => String(path).includes("/activity"))).toBe(false)
    await act(async () => { tree.unmount() })
    expect(apiFetch.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(true)
  })

  it("pulls the reader's own entry from another device, and the case's end, without a glow (10.18.0)", async () => {
    presenceAnswer = { activity: true, screens: 2, people: [] }
    const answer = { enabled: true, you: "ivan", names: {}, sections: {}, fields: {}, latestAt: at(0), endedAt: null }
    const own = { addedBy: "ivan", addedAt: at(4), changedBy: null, changedAt: null }
    activityAnswers = [{ ...answer, entries: {} }, { ...answer, entries: { e1: own }, latestAt: at(4) }, { ...answer, entries: { e1: own }, latestAt: at(4), endedAt: at(8) }]
    let tree!: ReturnType<typeof render>
    await act(async () => { tree = render(<Reader caseId="c-own" />) })
    await flush()
    onFresh.mockReset()
    for (const calls of [1, 2]) {
      await act(async () => { await vi.advanceTimersByTimeAsync(5_000) })
      await flush()
      expect(onFresh).toHaveBeenCalledTimes(calls)
    }
    expect(latest?.glow.entries).toEqual({})
    await act(async () => { tree.unmount() })
  })

  it("has the forms read again for a colleague's change made just before the first answer, without a glow", async () => {
    presenceAnswer = { activity: true, screens: 2, people: [] }
    const changedAt = new Date(Date.now() - 2_000).toISOString()
    activityAnswers = [{ enabled: true, you: "ivan", names: { maria: "Мария" }, entries: {}, sections: {}, fields: { "postop.dispositionNotes": { by: "maria", at: changedAt } }, latestAt: changedAt }]
    const heard = vi.fn()
    const off = onCaseActivityFreshFields("c-open", heard)
    let tree!: ReturnType<typeof render>
    await act(async () => { tree = render(<Reader caseId="c-open" />) })
    await flush()
    expect(heard).toHaveBeenCalledWith("postop")
    expect(latest?.glow.fields).toEqual({})
    off()
    await act(async () => { tree.unmount() })
  })

  it("leaves at once when the tablet sleeps or goes to the background, and comes back on waking", async () => {
    presenceAnswer = { people: [], screens: 1 }
    // The PWA's page, as far as the store looks at it: whether it is shown, and its change event.
    const listeners = new Set<() => void>()
    const page = {
      visibilityState: "visible",
      addEventListener: (_type: string, listener: () => void) => { listeners.add(listener) },
      removeEventListener: (_type: string, listener: () => void) => { listeners.delete(listener) },
    }
    vi.stubGlobal("document", page)
    const setShown = (shown: boolean) => { page.visibilityState = shown ? "visible" : "hidden"; for (const listener of listeners) listener() }
    let tree!: ReturnType<typeof render>
    await act(async () => { tree = render(<Reader caseId="c-sleep" />) })
    await flush()
    const presenceCalls = (method: string) => apiFetch.mock.calls.filter(([path, init]) => String(path).includes("/presence") && init?.method === method).length

    await act(async () => { setShown(false) })
    await flush()
    expect(presenceCalls("DELETE")).toBe(1)
    const postsAsleep = presenceCalls("POST")
    await act(async () => { vi.advanceTimersByTime(120_000) })
    await flush()
    expect(presenceCalls("POST")).toBe(postsAsleep)

    await act(async () => { setShown(true) })
    await flush()
    expect(presenceCalls("POST")).toBe(postsAsleep + 1)
    await act(async () => { tree.unmount() })
    vi.unstubAllGlobals()
  })

  it("while on, polls the case and glows another person's change for ten seconds", async () => {
    presenceAnswer = { activity: true, screens: 2, people: [{ name: "Иван", you: true, userId: "ivan", section: null }, { name: "Мария", you: false, userId: "maria", section: "intraop:drugs" }] }
    const base = { enabled: true, you: "ivan", names: { maria: "Мария" }, sections: {}, fields: {} }
    activityAnswers = [
      { ...base, entries: {}, latestAt: at(0) },
      { ...base, entries: { e1: { addedBy: "maria", addedAt: at(5), changedBy: null, changedAt: null } }, latestAt: at(5) },
    ]
    let tree!: ReturnType<typeof render>
    await act(async () => { tree = render(<Reader caseId="c2" />) })
    await flush()
    expect(latest?.activity?.latestAt).toBe(at(0))
    expect(latest?.glow.entries).toEqual({})
    expect(onFresh).not.toHaveBeenCalled()

    await act(async () => { vi.advanceTimersByTime(5_000) })
    await flush()
    expect(latest?.glow.entries).toEqual({ e1: "maria" })
    // The chart is told at once, so the entry is on screen while it glows.
    expect(onFresh).toHaveBeenCalledTimes(1)

    await act(async () => { vi.advanceTimersByTime(10_000) })
    await flush()
    expect(latest?.glow.entries).toEqual({})
    await act(async () => { tree.unmount() })
  })

  it("does not ask again while the last read is still on its way", async () => {
    presenceAnswer = { activity: true, screens: 2, people: [] }
    let release!: () => void
    const slow = new Promise<{ ok: boolean; json: () => Promise<unknown> }>(resolve => {
      release = () => resolve({ ok: true, json: () => Promise.resolve({ enabled: true, unchanged: true, latestAt: null }) })
    })
    apiFetch.mockImplementation((path: string, init?: { method?: string }) => {
      if (path.includes("/presence")) return init?.method === "DELETE" ? json({ left: true }) : json(presenceAnswer)
      return slow
    })
    let tree!: ReturnType<typeof render>
    await act(async () => { tree = render(<Reader caseId="c3" />) })
    await flush()
    await act(async () => { vi.advanceTimersByTime(16_000) })
    await flush()
    expect(apiFetch.mock.calls.filter(([path]) => String(path).includes("/activity")).length).toBe(1)
    release()
    await flush()
    await act(async () => { vi.advanceTimersByTime(5_000) })
    await flush()
    expect(apiFetch.mock.calls.filter(([path]) => String(path).includes("/activity")).length).toBe(2)
    await act(async () => { tree.unmount() })
  })
})
