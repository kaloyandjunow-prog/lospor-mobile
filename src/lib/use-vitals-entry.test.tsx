import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ tc: (key: string) => key, language: "en" }) }))
vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }))
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }))
vi.mock("@/lib/vitals-scan", () => ({ getImagePicker: () => null, prepareVitalsScanImage: vi.fn() }))

import { usePhoneMonitoringSmart } from "@/components/intraop/use-phone-smart-monitoring-equipment"
import type { LogEvent } from "@/lib/intraop-log-event"
import { useVitalsEntry } from "@/lib/use-vitals-entry"
import { render } from "@/test/render"

const start = new Date("2026-12-28T10:00:00.000Z")
const at = (minute: number) => new Date(start.getTime() + minute * 60_000).toISOString()
const vital = (id: string, minute: number, fields: Partial<LogEvent>) => ({ id, ts: at(minute), type: "vital", ...fields }) as LogEvent
const extubated = { id: "x", ts: at(11), type: "clinical_event", label: "Extubated" } as LogEvent

function entry(log: LogEvent[]) {
  let api!: ReturnType<typeof useVitalsEntry>
  function Probe() {
    api = useVitalsEntry(vi.fn() as never, vi.fn(async () => true), vi.fn(), null, log, { current: log }, vi.fn(), { current: start }, vi.fn(), vi.fn() as never, date => date, "c1", "error")
    return null
  }
  render(<Probe />)
  return { open: (minute: number) => { act(() => { api.openVitals("full", at(minute)) }); return { spO2: api.vSpO2, etco2: api.vEtco2 } } }
}

// The phone's log is newest first.
describe("the vitals sheet after extubation (10.19.2)", () => {
  it("does not offer the EtCO2 of before it, neither carried forward nor from a copied reading", () => {
    const before = vital("a", 10, { spO2: 99, etco2: 41 })
    expect(entry([extubated, before]).open(15)).toEqual({ spO2: "99", etco2: "" })
    expect(entry([extubated, vital("b", 10, { spO2: 99, etco2: 41, autoFilled: true })]).open(10)).toEqual({ spO2: "99", etco2: "" })
  })

  it("keeps it while the airway is in, and one that was measured after", () => {
    expect(entry([vital("a", 10, { spO2: 99, etco2: 41 })]).open(15)).toEqual({ spO2: "99", etco2: "41" })
    expect(entry([vital("b", 15, { spO2: 99, etco2: 38 }), extubated]).open(15)).toEqual({ spO2: "99", etco2: "38" })
  })
})

describe("the last reading under Monitoring", () => {
  it("is the last one measured, not the first and not a copied one", () => {
    const log = [vital("c", 20, { etco2: 44, autoFilled: true }), vital("b", 15, { etco2: 42 }), vital("a", 5, { etco2: 34 })]
    let smart: React.ReactElement<{ lastReading: (field: string) => unknown }> | undefined
    function Probe() {
      smart = usePhoneMonitoringSmart({
        monitoringScreen: "smart", isWatching: false, log, save: vi.fn() as never, monitoring: ["etco2Monitor"], setMonitoring: vi.fn(), saveMonitoring: vi.fn(),
        techniques: [], airwayExchange: { entries: () => [] } as never, vascularLines: () => [], startRef: { current: start }, suggestionContext: null as never,
        tc: key => key, MONITORING_OPTS: [] as never, fieldSaving: null, fieldSaveError: null, onReading: vi.fn(),
      }).monitoringSmart as typeof smart
      return null
    }
    render(<Probe />)
    expect(smart!.props.lastReading("etco2Monitor")).toEqual({ text: "42", at: at(15) })
  })
})
