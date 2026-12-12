import React from "react"
import { act } from "react-test-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const apiFetch = vi.fn()
vi.mock("@/lib/api", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }))
vi.mock("@/lib/use-case-lock", () => ({ getDeviceId: () => Promise.resolve("device-1") }))

import { render } from "@/test/render"
import { useCaseActivityStore, useOnCaseActivityFreshEntries, useReportCaseSection, type CaseActivitySnapshot } from "./case-activity-store"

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
})
