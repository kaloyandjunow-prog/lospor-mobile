import React from "react"
import { act } from "react-test-renderer"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ tc: (key: string) => key, t: (key: string) => key, language: "en" }) }))

import { pressByText, render } from "@/test/render"
import type { LogEvent } from "@/lib/intraop-log-event"
import type { RowSummary, RunningItem } from "@/lib/intraop-running"
import { showActionSheet, dismissActionSheet, getActionSheetSnapshot } from "@/lib/action-sheet-store"
import { sidewaysView } from "@/lib/sideways-view"
import { gestureHeld } from "@/lib/gesture-lock"
import { calmLanes } from "@/lib/intraop-calm"
import { ActionSheetHost } from "@/components/ActionSheetHost"
import { Animated } from "react-native"
import { CalmLaneNames } from "./CalmLanes"
import { CalmRowPanel } from "./CalmRowPanel"
import { quickPick, quickPickCatalog } from "@/lib/intraop-quick-pick"
import { defibrillationSheet } from "@/lib/defibrillation-knob"
import { CalmRunningDock } from "./CalmRunningDock"
import { IntraopLaneView, type LaneRowData } from "./IntraopLaneView"

const byId = (tree: ReturnType<typeof render>, id: string) => tree.root.findAll(node => node.props?.testID === id && typeof node.type !== "string")
const has = (tree: ReturnType<typeof render>, id: string) => tree.root.findAll(node => node.props?.testID === id).length > 0
const press = (tree: ReturnType<typeof render>, id: string) => {
  const node = byId(tree, id)[0]
  if (!node) throw new Error(`nothing with testID ${id}`)
  act(() => { node.props.onPress() })
}

const START = new Date(Date.UTC(2026, 11, 10, 8, 0))
const summary: RowSummary = { criticalParts: [], normalParts: ["BP 118/68", "HR 68"], drugParts: [], hasCritical: false, hasUnsynced: false }
const remi: RunningItem = { id: "inf-r1", label: "Remifentanil 0.1 mcg/kg/min", name: "Remifentanil", dose: "0.1 mcg/kg/min", color: "#38bdf8" }
const sevo: RunningItem = { id: "agent-Sevo", label: "Sevo 2%", name: "Sevo", dose: "2%", color: "#f59e0b" }
const drug: LogEvent = { id: "d1", ts: new Date(START.getTime() + 61 * 60000).toISOString(), type: "drug", name: "Ondansetron" } as LogEvent

afterEach(() => { sidewaysView.close(); dismissActionSheet() })

describe("the opened row of the new layout", () => {
  const panel = (over: Partial<React.ComponentProps<typeof CalmRowPanel>> = {}) => {
    const props = {
      col: 12, chartStart: START, phase: "maintenance" as const, summary, hasVital: true, rowEvents: [drug], running: [remi, sevo],
      gasRunning: false, labelOf: (event: LogEvent) => event.name ?? "", onClose: vi.fn(), onQuickAdd: vi.fn(), onOpenRunning: vi.fn(), onOpenEvent: vi.fn(),
      ...over,
    }
    return { props, tree: render(<CalmRowPanel {...props} />) }
  }

  it("shows four add buttons for the phase and the rest under More, each closing the panel before it opens", () => {
    const { props, tree } = panel()
    for (const action of ["vital", "drug", "fluid", "event"]) expect(has(tree, `timetable-quick-add-${action}`)).toBe(true)
    expect(has(tree, "timetable-quick-add-infusion")).toBe(false)
    press(tree, "calm-row-more")
    expect(has(tree, "timetable-quick-add-infusion")).toBe(true)
    press(tree, "timetable-quick-add-infusion")
    expect(props.onClose).toHaveBeenCalled()
    expect(props.onQuickAdd).toHaveBeenCalledWith(12, "infusion")
  })

  it("lists what runs; a line opens that item's menu at this row", () => {
    const { props, tree } = panel()
    press(tree, "timetable-running-inf-r1")
    expect(props.onOpenRunning).toHaveBeenCalledWith(remi, 12)
    expect(props.onClose).toHaveBeenCalled()
  })

  it("offers no add buttons on a watching screen", () => {
    const { tree } = panel({ onQuickAdd: undefined })
    expect(has(tree, "timetable-quick-add-vital")).toBe(false)
    expect(has(tree, "calm-master-search")).toBe(false)
  })

  it("searches everything from one box; a result opens its own sheet at this row with the item chosen", () => {
    quickPickCatalog.set({
      drugCats: [{ cat: "Opioids", color: "#3b82f6", drugs: [{ name: "Fentanyl" }] }], searchOnlyDrugs: [],
      infusions: [{ name: "Noradrenaline", color: "#a855f7" }], searchOnlyInfusions: [],
      fluids: [{ name: "Ringer lactate", cat: "Crystalloids", color: "#06b6d4" }], agents: [{ name: "Sevo", color: "#f59e0b" }],
      eventCats: [{ cat: "Airway", color: "#6366f1", events: [{ label: "Intubation" }] }, { cat: "Complications", color: "#ef4444", isComplication: true, events: [{ label: "Hypotension" }] }],
    })
    const { props, tree } = panel()
    const type = (text: string) => act(() => { byId(tree, "calm-master-search")[0].props.onChangeText(text) })
    type("nora")
    // Only the results while something is typed.
    expect(has(tree, "timetable-quick-add-vital")).toBe(false)
    expect(has(tree, "calm-master-hit-infusion-Noradrenaline")).toBe(true)
    press(tree, "calm-master-hit-infusion-Noradrenaline")
    expect(props.onClose).toHaveBeenCalled()
    expect(props.onQuickAdd).toHaveBeenCalledWith(12, "infusion")
    expect(quickPick.take("infusion")).toEqual({ kind: "infusion", name: "Noradrenaline", searchOnly: undefined, complication: undefined })

    type("hypot")
    press(tree, "calm-master-hit-event-Hypotension")
    expect(props.onQuickAdd).toHaveBeenLastCalledWith(12, "event")
    expect(quickPick.take("event")).toMatchObject({ name: "Hypotension", complication: true })

    // The panel's own actions are found by name and open as their buttons do, with nothing waiting.
    type("trRowVitals")
    press(tree, "calm-master-hit-action-trRowVitals")
    expect(props.onQuickAdd).toHaveBeenLastCalledWith(12, "vital")
    expect(quickPick.waiting("drug")).toBe(false)

    type("zzzz")
    expect(has(tree, "calm-master-none")).toBe(true)
  })

  it("turns a name and a number into ready-made entries: the bolus and the infusion, each in its own unit", () => {
    quickPickCatalog.set({
      drugCats: [{ cat: "Vasopressors", color: "#3b82f6", drugs: [{ name: "Noradrenaline", unit: "mcg" }] }], searchOnlyDrugs: [],
      infusions: [{ name: "Noradrenaline", color: "#a855f7", unit: "mcg/kg/min" }], searchOnlyInfusions: [], fluids: [], agents: [], eventCats: [],
      infusionRoutes: { Noradrenaline: ["IV"] }, infusionProfiles: { Noradrenaline: { IV: { unit: "mcg/kg/min", min: 0, max: 2 } } },
    })
    const { props, tree } = panel()
    act(() => { byId(tree, "calm-master-search")[0].props.onChangeText("nor 8") })
    expect(has(tree, "calm-master-dose-drug-Noradrenaline-8 mcg")).toBe(true)
    expect(has(tree, "calm-master-dose-infusion-Noradrenaline-8 mcg/kg/min")).toBe(true)
    expect(has(tree, "calm-master-dose-infusion-Noradrenaline-8 mL/hr")).toBe(true)
    // 8 mcg/kg/min is far above the library's range: said on the entry, not refused.
    expect(byId(tree, "calm-master-out-of-range")).toHaveLength(1)
    press(tree, "calm-master-dose-infusion-Noradrenaline-8 mL/hr")
    expect(props.onQuickAdd).toHaveBeenCalledWith(12, "infusion")
    expect(quickPick.take("infusion")).toMatchObject({ name: "Noradrenaline", amount: 8, unit: "mL/hr", entryUnit: "mL/hr", route: "IV" })
  })

  it("sets FGF and a shock's energy from a number; a shock opens its sheet at this row", () => {
    quickPickCatalog.set({ drugCats: [], searchOnlyDrugs: [], infusions: [], searchOnlyInfusions: [], fluids: [], agents: [], eventCats: [] })
    const { props, tree } = panel()
    const type = (text: string) => act(() => { byId(tree, "calm-master-search")[0].props.onChangeText(text) })
    type("FGF 2")
    press(tree, "calm-master-dose-action-FGF-2 L/min")
    expect(props.onQuickAdd).toHaveBeenLastCalledWith(12, "gas")
    expect(quickPick.take("gas")).toMatchObject({ amount: 2, field: "fgf" })
    type("defibTitle 200")
    press(tree, "calm-master-dose-action-defibTitle-200 J")
    expect(defibrillationSheet.current()).toBe(new Date(START.getTime() + 12 * 5 * 60000).toISOString())
    expect(quickPick.take("shock")).toMatchObject({ amount: 200, field: "energy" })
    defibrillationSheet.close()
  })
})

describe("the running dock", () => {
  it("names each running item with its dose and opens its menu", () => {
    const onOpen = vi.fn()
    const onLanes = vi.fn()
    const tree = render(<CalmRunningDock items={[remi, sevo]} onOpen={onOpen} onLanes={onLanes} />)
    expect(JSON.stringify(tree.toJSON())).toContain("0.1 mcg/kg/min")
    press(tree, "calm-dock-agent-Sevo")
    expect(onOpen).toHaveBeenCalledWith(sevo)
    press(tree, "calm-open-lanes")
    expect(onLanes).toHaveBeenCalled()
  })
  it("keeps a finger scrolling the chips from changing the tab", () => {
    const tree = render(<CalmRunningDock items={[remi, sevo]} onOpen={vi.fn()} />)
    const rail = tree.root.findAll(node => typeof node.props?.onTouchStart === "function" && node.props?.horizontal)[0]
    if (!rail) throw new Error("no chip rail")
    act(() => { rail.props.onTouchStart() })
    expect(gestureHeld()).toBe(true)
    act(() => { rail.props.onTouchEnd() })
    expect(gestureHeld()).toBe(false)
  })
})

describe("the strips' names", () => {
  it("names every lane and ignores touches", () => {
    const lanes = calmLanes([10, 11], new Map([[10, [remi, sevo]], [11, [remi, sevo]]]))
    const tree = render(<CalmLaneNames lanes={lanes} open={new Animated.Value(0)} />)
    expect(tree.root.findAll(node => node.props?.testID === "calm-lane-names")[0]?.props.pointerEvents).toBe("none")
    for (const lane of lanes) expect(has(tree, `calm-lane-name-${lane.id}`)).toBe(true)
    expect(JSON.stringify(tree.toJSON())).toContain("Remifentanil")
  })
})

describe("the sideways view", () => {
  const rowsUpTo = 14
  const chartRows = Array.from({ length: rowsUpTo }, (_, i) => i)
  const runningByCol = new Map<number, RunningItem[]>(chartRows.map(col => [col, col >= 2 ? [remi] : []]))
  const rows = new Map<number, LaneRowData>(chartRows.map(col => [col, { vital: { systolic: 118, diastolic: 68 }, rowEvents: col === 12 ? [drug] : [], running: runningByCol.get(col) ?? [], summary }]))
  const view = (onOpenRunning = vi.fn(), onOpenRow = vi.fn()) => render(
    <IntraopLaneView chartRows={chartRows} chartStart={START} currentCol={12} nowSlotPercent={40} rows={rows} runningByCol={runningByCol}
      lanes={calmLanes(chartRows, runningByCol)} onOpenRunning={onOpenRunning} onOpenRow={onOpenRow} />,
  )

  it("is drawn only while open, and the cross closes it", () => {
    const tree = view()
    expect(has(tree, "intraop-lane-view")).toBe(false)
    act(() => sidewaysView.open())
    expect(has(tree, "intraop-lane-view")).toBe(true)
    expect(has(tree, "lanes-now-line")).toBe(true)
    press(tree, "lanes-close")
    expect(has(tree, "intraop-lane-view")).toBe(false)
  })

  it("opens a bar's menu at the column tapped, and an entry mark opens that row upright", () => {
    const onOpenRunning = vi.fn()
    const onOpenRow = vi.fn()
    const tree = view(onOpenRunning, onOpenRow)
    act(() => sidewaysView.open())
    press(tree, "lane-cell-inf-r1-7")
    expect(onOpenRunning).toHaveBeenCalledWith(remi, 7)
    // Off the web the menu is the system's own, drawn upright: the view stepped aside for it.
    act(() => sidewaysView.open())
    press(tree, "lanes-mark-12")
    expect(onOpenRow).toHaveBeenCalledWith(12)
    expect(sidewaysView.isOpen()).toBe(false)
  })
})

describe("a menu opened from the sideways view", () => {
  it("is drawn sideways; a choice brings the screen upright, cancel keeps it", () => {
    act(() => sidewaysView.open())
    const onStop = vi.fn()
    act(() => showActionSheet({ title: "Remifentanil", actions: [{ label: "Stop", onPress: onStop }, { label: "Cancel", cancel: true }] }))
    const tree = render(<ActionSheetHost />)
    expect(has(tree, "action-sheet-sideways")).toBe(true)
    const pressLabel = (label: string) => pressByText(tree, label)
    pressLabel("Cancel")
    expect(sidewaysView.isOpen()).toBe(true)
    act(() => showActionSheet({ title: "Remifentanil", actions: [{ label: "Stop", onPress: onStop }, { label: "Cancel", cancel: true }] }))
    pressLabel("Stop")
    expect(onStop).toHaveBeenCalled()
    expect(sidewaysView.isOpen()).toBe(false)
    expect(getActionSheetSnapshot()).toBeNull()
  })
})
