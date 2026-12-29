import React from "react"
import { act } from "react-test-renderer"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { LogEvent } from "@lospor/core/intraop-types"
import type { IntraopItemKind } from "@lospor/core/intraop-commands"

type Option = { label: string; onPress?: () => void }
const sheet = vi.fn<(title: string, subtitle: string | undefined, options: Option[]) => void>()
vi.mock("@/lib/notify", () => ({ actionSheet: (title: string, subtitle: string | undefined, options: Option[]) => sheet(title, subtitle, options), notify: vi.fn() }))

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "en", bulgarianNames: {} }) }))

import { render } from "@/test/render"
import { cellMenuSheets, useIntraopCellMenu, type CellMenuSheets, type ContinuousCell } from "./use-intraop-cell-menu"
import { CELL_MENU_COPY } from "./intraop-cell-menu-copy"

// 10.9.1: Resume, for everything that continues, on the phone as on the web: from now a new start at the cell, from the stop the stop
// taken away. A second agent is started from a running agent's menu.
const T0 = Date.parse("2026-11-29T20:30:00.000Z")
const at = (min: number) => new Date(T0 + min * 60_000).toISOString()
const L = CELL_MENU_COPY.en.labels

type Case = { item: { kind: IntraopItemKind; key: string }; events: LogEvent[] }
const cases: Record<string, Case> = {
  agent: { item: { kind: "agent", key: "Sevoflurane" }, events: [
    { id: "a1", ts: at(10), type: "agent_start", name: "Sevoflurane", value: "2", agentMode: "concurrent" },
    { id: "a2", ts: at(70), type: "agent_stop", name: "Sevoflurane", agentMode: "concurrent" }] },
  gas: { item: { kind: "gas", key: "gas" }, events: [{ id: "g1", ts: at(10), type: "gas_start", fgf: 2, fio2: 50 } as LogEvent, { id: "g2", ts: at(70), type: "gas_stop" } as LogEvent] },
  jet: { item: { kind: "jet", key: "jet" }, events: [{ id: "j1", ts: at(10), type: "jet_start" } as LogEvent, { id: "j2", ts: at(70), type: "jet_stop" } as LogEvent] },
  infusion: { item: { kind: "infusion", key: "inf-1" }, events: [
    { id: "i1", ts: at(10), type: "infusion_start", infId: "inf-1", name: "Propofol", rate: "10", unit: "mL/h" } as LogEvent,
    { id: "i2", ts: at(70), type: "infusion_stop", infId: "inf-1" } as LogEvent] },
  bag: { item: { kind: "fluid", key: "fl-1" }, events: [
    { id: "f1", ts: at(10), type: "fluid_start", fluidId: "fl-1", name: "Ringer", volume: "500", rate: "", unit: "mL", fluidEntryMode: "VOLUME" } as LogEvent,
    { id: "f2", ts: at(70), type: "fluid_end", fluidId: "fl-1", administeredVolumeMl: 180 } as LogEvent] },
  rate: { item: { kind: "fluid", key: "fl-2" }, events: [
    { id: "r1", ts: at(10), type: "fluid_start", fluidId: "fl-2", name: "Ringer", volume: "", rate: "600", unit: "mL/h", fluidEntryMode: "RATE" } as LogEvent,
    { id: "r2", ts: at(70), type: "fluid_end", fluidId: "fl-2" } as LogEvent] },
}

function setup(events: LogEvent[], item: Case["item"], col = 18) {
  const syncLog = vi.fn()
  const sheets: CellMenuSheets = { changeDose: vi.fn(), changeSyringe: vi.fn(), switchAgent: vi.fn(), secondAgent: vi.fn(), stopWithData: vi.fn(() => false), editPoint: vi.fn(), openSection: vi.fn(), repeatDose: vi.fn() }
  let menu!: ReturnType<typeof useIntraopCellMenu>
  function Probe() {
    menu = useIntraopCellMenu({ log: events, syncLog, chartStart: new Date(T0), startedAt: new Date(at(0)), endedAt: null, timeZone: "UTC", locale: "en", readOnly: false, now: () => new Date(at(120)), sheets })
    return null
  }
  render(<Probe />)
  act(() => { menu.openContinuous({ ...item, col, title: item.key }) })
  const options = sheet.mock.calls.at(-1)![2]
  const press = (label: string) => act(() => { options.find(option => option.label === label)!.onPress?.() })
  return { syncLog, sheets, options, press }
}

beforeEach(() => { sheet.mockClear() })

describe("Resume on the phone, for everything that continues (10.9.1)", () => {
  for (const [name, { item, events }] of Object.entries(cases)) {
    it(`a stopped ${name}: both ways are in the menu; Resume starts it again at the cell`, () => {
      const { syncLog, options, press } = setup(events, item)
      expect(options.map(option => option.label)).toEqual(expect.arrayContaining([L.resume, L.resume_from_stop]))
      press(L.resume)
      const next = syncLog.mock.calls[0]![0] as LogEvent[]
      expect(next).toHaveLength(3)
      expect(next[2]).toMatchObject({ ts: at(18 * 5), type: events[0]!.type })
      expect(next.map(event => event.id)).toContain(events[1]!.id)
    })

    it(`a stopped ${name}: Resume from the stop takes the stop away and writes nothing`, () => {
      const { syncLog, press } = setup(events, item)
      press(L.resume_from_stop)
      expect((syncLog.mock.calls[0]![0] as LogEvent[]).map(event => event.id)).toEqual([events[0]!.id])
    })
  }

  it("a bag starts again with what was left in it", () => {
    const { syncLog, press } = setup(cases.bag!.events, cases.bag!.item)
    press(L.resume)
    expect((syncLog.mock.calls[0]![0] as LogEvent[])[2]).toMatchObject({ type: "fluid_start", fluidId: "fl-1", volume: "320" })
  })

  it("a rate starts again at the same rate", () => {
    const { syncLog, press } = setup(cases.rate!.events, cases.rate!.item)
    press(L.resume)
    expect((syncLog.mock.calls[0]![0] as LogEvent[])[2]).toMatchObject({ type: "fluid_start", rate: "600", volume: "" })
  })

  it("an empty bag says so and writes nothing", () => {
    const events = cases.bag!.events.map(event => event.type === "fluid_end" ? { ...event, administeredVolumeMl: 500 } : event) as LogEvent[]
    const { syncLog, press } = setup(events, cases.bag!.item)
    press(L.resume)
    expect(syncLog).not.toHaveBeenCalled()
  })
})

describe("a second agent on the phone (10.9.1)", () => {
  it("is in a running agent's menu and opens the agent sheet for a new one", () => {
    const { sheets, options, press } = setup([cases.agent!.events[0]!], cases.agent!.item, 8)
    expect(options.map(option => option.label)).toContain(L.second_agent)
    press(L.second_agent)
    expect(sheets.secondAgent).toHaveBeenCalledWith(expect.objectContaining({ kind: "agent", key: "Sevoflurane" }), expect.any(String))
  })

  it("is not in an infusion's menu", () => {
    const { options } = setup([cases.infusion!.events[0]!], cases.infusion!.item, 8)
    expect(options.map(option => option.label)).not.toContain(L.second_agent)
  })

  it("the screen's sheets open the agent sheet for a new agent, with no agent name", () => {
    const openAgent = vi.fn()
    const sheets = cellMenuSheets({ openAgent, openGas: vi.fn(), openJet: vi.fn(), infusions: [], openInfusion: vi.fn(), fluids: [], openFluidEnd: vi.fn(), editEvent: vi.fn(), openVitals: vi.fn(), selectTab: vi.fn(), repeatSave: vi.fn(), repeatPick: vi.fn() })
    sheets.secondAgent({ kind: "agent", key: "Sevoflurane", col: 8, title: "x" } as ContinuousCell, at(40))
    expect(openAgent).toHaveBeenCalledWith(at(40))
  })
})

it("Edit on a reading opens the vitals with its values; on anything else, the entry's editor", () => {
  const editEvent = vi.fn(), openVitals = vi.fn()
  const sheets = cellMenuSheets({ openAgent: vi.fn(), openGas: vi.fn(), openJet: vi.fn(), infusions: [], openInfusion: vi.fn(), fluids: [], openFluidEnd: vi.fn(), editEvent, openVitals, selectTab: vi.fn(), repeatSave: vi.fn(), repeatPick: vi.fn() })
  sheets.editPoint({ id: "v", ts: at(10), type: "vital", systolic: 120 } as LogEvent)
  expect(openVitals).toHaveBeenCalledWith("full", at(10), "v")
  expect(editEvent).not.toHaveBeenCalled()
  const drug = { id: "d", ts: at(10), type: "drug", name: "Fentanyl" } as LogEvent
  sheets.editPoint(drug)
  expect(editEvent).toHaveBeenCalledWith(drug)
})
