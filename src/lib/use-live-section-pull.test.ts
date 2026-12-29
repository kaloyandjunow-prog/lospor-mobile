import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  unsaved: false,
  revision: 3 as number | null,
  hydrate: [] as unknown[][],
  record: {} as Record<string, unknown>,
  during: null as null | (() => void),
}))
vi.mock("react-native", () => ({ TextInput: { State: { currentlyFocusedInput: () => null } } }))
vi.mock("@/lib/api", () => ({
  apiJson: vi.fn(async () => { state.during?.(); return state.record }),
}))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: {
    hasUnsavedChanges: () => state.unsaved,
    changeMark: () => String(state.revision),
    hydrateSection: (...args: unknown[]) => { state.hydrate.push(args) },
  },
}))
vi.mock("@/lib/case-activity-store", () => ({ onCaseActivityFreshFields: () => () => {} }))

import { pullSectionOnce, resetFormActivityForTests } from "./use-live-section-pull"

function form(values: Record<string, unknown>) {
  const current = { ...values }
  return {
    current,
    getValues: () => ({ ...current }),
    setValue: vi.fn((name: string, value: unknown) => { current[name] = value }),
    payloadOf: (v: Record<string, unknown>) => ({ ...v }),
    toForm: (saved: Record<string, unknown>): Record<string, unknown> => ({ disposition: saved.disposition ?? null, notes: saved.notes ?? "" }),
    afterTakeIn: vi.fn(),
  }
}

// Editing cues (10.15.0): an open tablet form takes in a colleague's saved change.
describe("an open tablet form taking in a colleague's change", () => {
  beforeEach(() => {
    resetFormActivityForTests()
    state.unsaved = false
    state.revision = 3
    state.hydrate = []
    state.during = null
    state.record = { postop: { disposition: "ICU", notes: "", syncRevision: 4 } }
  })

  it("fills in only what differs and moves the confirmed copy and revision with it", async () => {
    const f = form({ disposition: "WARD", notes: null })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("done")
    expect(f.setValue.mock.calls).toEqual([["disposition", "ICU", { shouldDirty: false }]])
    expect(state.hydrate[0]).toEqual(["c1", "postop", { disposition: "ICU", notes: null }, 4])
    expect(f.afterTakeIn).toHaveBeenCalledWith({ disposition: "ICU", notes: null })
  })

  it("empties a field the colleague emptied, and records it as saved", async () => {
    state.record = { postop: { disposition: "ICU", syncRevision: 4 } }
    const f = form({ disposition: "ICU", notes: "Shivering" })
    f.toForm = (saved: Record<string, unknown>) => ({ disposition: saved.disposition ?? null, notes: undefined })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("done")
    expect(f.setValue.mock.calls).toEqual([["notes", "", { shouldDirty: false }]])
    expect((state.hydrate[0] as unknown[])[2]).toMatchObject({ notes: "" })
  })

  it("waits while anything typed here is not yet saved", async () => {
    state.unsaved = true
    const f = form({ disposition: "WARD" })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("busy")
    expect(f.setValue).not.toHaveBeenCalled()
  })

  it("reads again when this screen saved while the case was read", async () => {
    state.during = () => { state.revision = 5 }
    const f = form({ disposition: "WARD" })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("busy")
    expect(f.setValue).not.toHaveBeenCalled()
    expect(state.hydrate).toHaveLength(0)
  })
})

describe("a finger on the tablet", () => {
  it("counts as busy while down and for a moment after, then is quiet", async () => {
    const { noteFormTouch, formLooksBusy, FORM_QUIET_MS } = await import("./use-live-section-pull")
    resetFormActivityForTests()
    expect(formLooksBusy()).toBe(false)
    noteFormTouch(true)
    expect(formLooksBusy()).toBe(true)
    noteFormTouch(false)
    expect(formLooksBusy()).toBe(true)
    expect(formLooksBusy(Date.now() + FORM_QUIET_MS + 10)).toBe(false)
  })

  it("stops honouring a press whose release was never heard", async () => {
    const { noteFormTouch, formLooksBusy, FORM_MAX_HOLD_MS } = await import("./use-live-section-pull")
    resetFormActivityForTests()
    noteFormTouch(true)
    expect(formLooksBusy(Date.now() + 5_000)).toBe(true)
    expect(formLooksBusy(Date.now() + FORM_MAX_HOLD_MS + 10)).toBe(false)
  })
})
