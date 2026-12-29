import React from "react"
import { act } from "react-test-renderer"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const state = vi.hoisted(() => ({ record: {} as Record<string, unknown>, poll: null as null | (() => Promise<void>), busy: false, local: null as unknown, revision: 1 }))
vi.mock("react-native", () => ({ TextInput: {}, AppState: { currentState: "active", addEventListener: () => ({ remove: () => {} }) } }))
vi.mock("@/lib/api", () => ({ apiJson: vi.fn(async () => state.record) }))
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }))
vi.mock("@/lib/preferences-context", () => { const tc = (key: string) => key; return { usePreferences: () => ({ tc }) } })
vi.mock("@/lib/use-live-section-pull", () => ({ formLooksBusy: () => state.busy }))
vi.mock("@/lib/use-case-live-updates", () => ({ useCaseLiveUpdates: (_id: string, refresh: () => Promise<void>) => { state.poll = refresh } }))
vi.mock("@/lib/case-activity-store", () => ({ useOnCaseActivityFreshEntries: () => {} }))
vi.mock("@/lib/pending-intraop-events", () => ({ loadPendingIntraopEvents: async () => [], mergeLogWithPendingIntraopEvents: (log: unknown[]) => log }))
vi.mock("@/lib/autosave-manager", () => ({ autosaveManager: {
  flushCase: async () => {}, changeMark: () => String(state.revision), confirmFields: () => {}, hydrateSection: () => {}, getState: () => ({ status: "idle" }),
  outbox: { load: async () => state.local }, eventMutations: { load: async () => [] },
} }))

import { useIntraopCaseLoader } from "./use-intraop-case-loader"

type Args = Parameters<typeof useIntraopCaseLoader>[0]
const shown: Record<string, unknown> = {}
const ref = <T,>(current: T) => ({ current })
const setter = (name: string) => (value: unknown) => { shown[name] = typeof value === "function" ? (value as (before: unknown) => unknown)(shown[name]) : value }
const pendingSaves = ref(0)
const base = {
  caseId: "c1", monitoringOptions: [], complicationItems: [], errorLabel: "Error",
  enqueueEventSave: (operation: () => Promise<unknown>) => operation(), runBatched: (fn: () => void) => fn(),
  pendingSaveCountRef: pendingSaves, legacyWebLogNeedsSyncRef: ref(false), baseIntraopUpdatedAtRef: ref(null), startRef: ref(null), endedAtRef: ref(null),
  applyActiveState: () => {},
  adoptAirway: (values: Record<string, unknown>) => { shown.airway = values },
  hydrateFluidStatus: (values: unknown) => { shown.fluid = values }, hydrateLabs: (values: unknown) => { shown.labs = values },
} as Record<string, unknown>
for (const name of ["CaseInfo", "Techniques", "Positions", "Monitoring", "Preop", "CaseMonthYear", "CaseStartTime", "CaseEndTime", "CaseEndNextDay", "CaseTimezone", "AwVentExpanded",
  "AdvMonOpen", "VascularAccesses", "PremedEveningText", "PremedMorningText", "SelectedComplications", "ComplicationsNotes", "PendingCount", "SyncState", "SyncErrorMessage",
  "Log", "ElapsedMs", "Timetable", "TtColCount", "CaseLoaded"]) base[`set${name}`] = setter(name)
function Screen({ picking = false }: { picking?: boolean }) { useIntraopCaseLoader({ ...base, airwayPickerOpen: picking } as unknown as Args); return null }

const record = (intraop: Record<string, unknown>, preop: Record<string, unknown> = { weightKg: 80 }) =>
  ({ status: "IN_PROGRESS", clinicalMode: "ADULT", preop, intraop: { keyEvents: { log: [] }, techniques: ["GA"], bloodLossMl: 100, airwayDevices: [], complications: null, ...intraop } })

async function open(props: { picking?: boolean } = {}) { await act(async () => { render(<Screen {...props} />) }) }
const look = () => act(async () => { await state.poll!() })

describe("an open intraop screen while another device changes the case", () => {
  beforeEach(() => {
    for (const key of Object.keys(shown)) delete shown[key]
    shown.ComplicationsNotes = ""
    shown.VascularAccesses = []
    Object.assign(state, { record: record({}), busy: false, local: null })
    pendingSaves.current = 0
  })

  it("takes in the technique, the airway, blood loss, labs and the weight by itself", async () => {
    await open()
    expect(shown.Techniques).toEqual(["GA"])
    state.record = record({ techniques: ["GA", "Epidural"], bloodLossMl: 400, airwayDevices: ["LMA"], lmaSize: 4, labResults: [{ id: "k" }] }, { weightKg: 92 })
    await look()
    expect(shown.Techniques).toEqual(["GA", "Epidural"])
    expect(shown.fluid).toEqual({ urineMl: null, bloodLossMl: 400 })
    expect(shown.airway).toMatchObject({ awDevices: ["LMA"], awLmaSize: "4" })
    expect(shown.labs).toEqual([{ id: "k" }])
    expect(shown.Preop).toMatchObject({ weight: 92 })
  })

  it.each([
    ["someone is typing or has just tapped", () => { state.busy = true }],
    ["a save of this screen is on its way", () => { pendingSaves.current = 1 }],
    ["something waits offline", () => { state.local = { bloodLossMl: 150 } }],
  ])("waits while %s, and takes it in afterwards", async (_label, hold) => {
    await open()
    state.record = record({ bloodLossMl: 400 })
    hold()
    await look()
    expect(shown.fluid).toEqual({ urineMl: null, bloodLossMl: 100 })
    Object.assign(state, { busy: false, local: null })
    pendingSaves.current = 0
    await look()
    expect(shown.fluid).toEqual({ urineMl: null, bloodLossMl: 400 })
  })

  it("waits while the sizes of an airway device are being chosen", async () => {
    await open({ picking: true })
    state.record = record({ bloodLossMl: 400 })
    await look()
    expect(shown.fluid).toEqual({ urineMl: null, bloodLossMl: 100 })
  })

  it("leaves unsaved complication notes, and does nothing when nothing changed", async () => {
    await open()
    shown.ComplicationsNotes = "typed, not saved"
    shown.Techniques = "untouched"
    await look()
    expect(shown.Techniques).toBe("untouched")
    state.record = record({ bloodLossMl: 400 })
    await look()
    expect(shown.ComplicationsNotes).toBe("typed, not saved")
  })
})
