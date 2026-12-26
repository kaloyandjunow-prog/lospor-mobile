import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

// A corrected reading has to reach the server, and the readings copied from it have to follow (10.18.0).
// The vitals sheet wrote the log's ref itself before handing the edit to syncLog, which compares against that ref:
// the edit was compared with itself and nothing was sent.

const staged = vi.hoisted(() => [] as { kind: string; eventId: string; ops?: { add: { id: string; systolic?: number }[]; remove: string[] } }[])

vi.mock("expo-haptics", () => ({ notificationAsync: vi.fn(async () => {}), NotificationFeedbackType: {} }))
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ t: (key: string) => key, tc: (key: string) => key }) }))
vi.mock("@/lib/vitals-scan", () => ({ getImagePicker: () => null, prepareVitalsScanImage: vi.fn() }))
vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }))
vi.mock("@/lib/pending-intraop-events", async importOriginal => ({
  ...(await importOriginal<typeof import("@/lib/pending-intraop-events")>()),
  loadPendingIntraopEvents: vi.fn(async () => []),
  storePendingIntraopEvents: vi.fn(async () => {}),
}))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: {
    getRevision: () => 1, setRevision: vi.fn(), appendEvent: vi.fn(async () => {}),
    stageEventMutation: vi.fn(async (operation: never) => { staged.push(operation) }),
    eventMutations: { load: async () => [] }, getState: () => ({ status: "saved" }),
  },
  onEventRefused: () => () => {},
}))

import type { LogEvent } from "@/lib/intraop-log-event"
import { eventsToTimetable, roundDown5Min } from "@/lib/intraop-projection"
import { useIntraopEventPersistence } from "./use-intraop-event-persistence"
import { quickPick } from "./intraop-quick-pick"
import { useVitalsEntry } from "./use-vitals-entry"

const start = new Date("2026-09-27T12:00:00.000Z")
const vital = (id: string, minutes: number, extra: Partial<LogEvent> = {}): LogEvent =>
  ({ id, type: "vital", ts: new Date(start.getTime() + minutes * 60_000).toISOString(), systolic: 120, diastolic: 70, heartRate: 80, ...extra })

async function mount(initial: LogEvent[]) {
  staged.length = 0
  const logRef = { current: initial }
  const got = {} as { entry: ReturnType<typeof useVitalsEntry>; persistence: ReturnType<typeof useIntraopEventPersistence> }
  function Harness() {
    const [log, setLog] = React.useState(initial)
    const startRef = { current: start }
    got.persistence = useIntraopEventPersistence({
      caseId: "case-1", entryTs: null, setEntryTs: () => {}, log, logRef, startRef,
      legacyWebLogNeedsSyncRef: { current: false }, baseIntraopUpdatedAtRef: { current: null },
      enqueueEventSave: operation => operation(), setLog, setTimetable: () => {}, setElapsedMs: () => {},
      setSyncState: () => {}, setLastSavedAt: () => {}, setPendingCount: () => {}, noteVitalsRef: { current: () => {} },
    })
    got.entry = useVitalsEntry(got.persistence.save as never, got.persistence.syncLog, () => {}, null, log, logRef, setLog, startRef, () => {}, eventsToTimetable, roundDown5Min, "case-1", "Error")
    return null
  }
  await act(async () => { render(<Harness />) })
  return { logRef, got }
}

describe("a blood pressure typed in the row panel's search", () => {
  const typed = async (initial: LogEvent[], minutes: number) => {
    const { logRef, got } = await mount(initial)
    quickPick.set({ kind: "vital", name: "Vitals", pressure: { systolic: 135, diastolic: 85 } })
    await act(async () => { got.entry.openVitals("full", new Date(start.getTime() + minutes * 60_000).toISOString()) })
    return { logRef, got }
  }

  it("is charted at once and alone: the earlier heart rate is not repeated as read now", async () => {
    const { logRef, got } = await typed([vital("a", 0)], 10)
    expect(got.entry.vitOpen).toBe(false)
    const added = logRef.current.find(event => event.id !== "a")
    expect(added).toMatchObject({ type: "vital", systolic: 135, diastolic: 85, ts: "2026-09-27T12:10:00.000Z" })
    expect(added?.heartRate).toBeUndefined()
  })

  it("joins a reading of that cell that has no pressure", async () => {
    const { logRef, got } = await typed([vital("a", 10, { systolic: undefined, diastolic: undefined })], 10)
    expect(got.entry.vitOpen).toBe(false)
    expect(logRef.current).toHaveLength(1)
    expect(logRef.current[0]).toMatchObject({ id: "a", systolic: 135, diastolic: 85, heartRate: 80 })
  })

  it("asks in the sheet before it replaces a pressure already there", async () => {
    const { logRef, got } = await typed([vital("a", 10)], 10)
    expect(got.entry.vitOpen).toBe(true)
    expect([got.entry.vSys, got.entry.vDia, got.entry.vHR]).toEqual(["135", "85", "80"])
    expect(logRef.current[0]).toMatchObject({ systolic: 120, diastolic: 70 })
  })

  it("is taken once: the next opening is the sheet as usual", async () => {
    const { got } = await typed([], 10)
    await act(async () => { got.entry.openVitals("full", start.toISOString()) })
    expect(got.entry.vitOpen).toBe(true)
  })
})

describe("a corrected reading", () => {
  it("is sent, with the copies made from it", async () => {
    const { logRef, got } = await mount([vital("a", 0), vital("a1", 5, { autoFilled: true })])
    await act(async () => { got.entry.openVitals("full", start.toISOString()) })
    await act(async () => { got.entry.setVSys("150") })
    await act(async () => { got.entry.confirmVitals() })
    expect(logRef.current.map(event => event.systolic)).toEqual([150, 150])
    const sent = staged.flatMap(operation => operation.ops ? operation.ops.add.map(event => event.id) : [operation.eventId])
    expect(sent.sort()).toEqual(["a", "a1"])
  })
})

describe("a reading edited from its own menu", () => {
  it("opens that reading with its values, also when another one shares its cell", async () => {
    const { logRef, got } = await mount([vital("a", 1), vital("b", 3, { systolic: 95, diastolic: 55 })])
    await act(async () => { got.entry.openVitals("full", vital("b", 3).ts, "b") })
    expect([got.entry.vitOpen, got.entry.vSys, got.entry.vDia]).toEqual([true, "95", "55"])
    await act(async () => { got.entry.setVSys("105") })
    await act(async () => { got.entry.confirmVitals() })
    expect(logRef.current.map(event => event.systolic)).toEqual([120, 105])
  })
})

describe("a removed reading", () => {
  it("takes its copies along, and Undo brings all of them back", async () => {
    const source = vital("a", 0)
    const { logRef, got } = await mount([source, vital("a1", 5, { autoFilled: true })])
    await act(async () => { await got.persistence.deleteEvent(source) })
    expect(logRef.current).toEqual([])
    await act(async () => { await got.persistence.removalUndo!.undo() })
    expect(logRef.current.map(event => [event.systolic, !!event.autoFilled])).toEqual([[120, false], [120, true]])
  })
})
