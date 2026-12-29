import React from "react"
import { act } from "react-test-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const state = vi.hoisted(() => ({
  listener: null as null | ((part: "preop" | "postop") => void),
  reads: 0,
  release: null as null | (() => void),
  unsaved: false,
}))
vi.mock("react-native", () => ({ TextInput: { State: { currentlyFocusedInput: () => null } } }))
vi.mock("@/lib/api", () => ({
  apiJson: vi.fn(() => new Promise(resolve => {
    state.reads += 1
    state.release = () => resolve({ postop: { disposition: "ICU", syncRevision: 4 } })
  })),
}))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: { hasUnsavedChanges: () => state.unsaved, getRevision: () => 3, changeMark: () => "3", hydrateSection: vi.fn(), confirmFields: vi.fn() },
}))
vi.mock("@/lib/case-activity-store", () => ({
  onCaseActivityFreshFields: (_caseId: string, listener: (part: "preop" | "postop") => void) => {
    state.listener = listener
    return () => { state.listener = null }
  },
}))

const look = vi.hoisted(() => ({ onVersion: null as null | ((version: Record<string, unknown>) => void) }))
vi.mock("@/lib/use-case-version", () => ({ useCaseVersion: (_id: string, onVersion: typeof look.onVersion) => { look.onVersion = onVersion } }))

import { resetFormActivityForTests, useLiveSectionPull } from "./use-live-section-pull"

const form = {
  getValues: () => ({ disposition: "WARD" }),
  setValue: vi.fn(),
  payloadOf: (values: Record<string, unknown>) => ({ ...values }),
  toForm: (saved: Record<string, unknown>) => ({ disposition: saved.disposition ?? null }),
}
function Harness() {
  useLiveSectionPull("c1", "postop", form)
  return null
}
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve() })

describe("one read at a time", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetFormActivityForTests()
    state.reads = 0
    state.unsaved = false
  })
  afterEach(() => vi.useRealTimers())

  it("reads the case when a look finds it changed, with editing cues off too, and not for its own saved copy", async () => {
    render(<Harness />)
    act(() => look.onVersion!({ postopRevision: 3 }))
    act(() => look.onVersion!({ preopRevision: 9 }))
    await flush()
    expect(state.reads).toBe(0)
    act(() => look.onVersion!({ postopRevision: 4 }))
    await flush()
    expect(state.reads).toBe(1)
  })

  it("reads a change that arrives meanwhile after the first read, not alongside it", async () => {
    render(<Harness />)
    act(() => state.listener!("postop"))
    await flush()
    expect(state.reads).toBe(1)
    act(() => state.listener!("postop")) // another colleague change while the first read is out
    act(() => state.listener!("postop"))
    await flush()
    expect(state.reads).toBe(1) // still just the one in flight
    await act(async () => { state.release!(); await Promise.resolve(); await Promise.resolve() })
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    expect(state.reads).toBe(2) // the change that came meanwhile is read once, after
    await act(async () => { state.release!(); await Promise.resolve(); await Promise.resolve() })
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(state.reads).toBe(2) // and nothing keeps polling
  })
})
