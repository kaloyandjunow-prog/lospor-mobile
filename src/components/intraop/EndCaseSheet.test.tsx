import React from "react"
import { act } from "react-test-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))
vi.mock("expo-haptics", () => ({}))
vi.mock("@/components/VitalStepper", () => ({ VitalStepper: () => null }))
vi.mock("@/lib/preferences-context", () => ({
  usePreferences: () => ({ tc: (key: string) => key }),
}))

import { render } from "@/test/render"
import {
  EndCaseSheet,
  type EndCaseCleanupItem,
  type EndCaseStopContext,
} from "./EndCaseSheet"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import { PumpTotalField } from "./TciSheetFields"
import { VitalStepper } from "@/components/VitalStepper"

// 10.9.0: the wheels have no box to type in; a test turns them as a finger does.
type Tree = { root: { findAll: (match: (node: { type: unknown; props: Record<string, unknown> }) => boolean) => { props: Record<string, unknown> }[] } }
function wheelColumn(tree: Tree, id: string) {
  return tree.root.findAll(node => node.props?.testID === id && typeof node.type !== "string" && typeof node.props.onChange === "function")[0]!
}
function setWheel(tree: Tree, digits: string) {
  const hour = Number(digits.slice(0, 2))
  const minute = Number(digits.slice(2, 4))
  act(() => { (wheelColumn(tree, "time-wheel-hours").props.onChange as (value: number) => void)(hour) })
  act(() => { (wheelColumn(tree, "time-wheel-minutes").props.onChange as (value: number) => void)(minute) })
}
function wheelTime(tree: Tree): string {
  const two = (value: unknown) => String(value).padStart(2, "0")
  return `${two(wheelColumn(tree, "time-wheel-hours").props.value)}:${two(wheelColumn(tree, "time-wheel-minutes").props.value)}`
}


function renderSheet(items: EndCaseCleanupItem[], onFinalize = vi.fn(), fluidTotalsAt?: (endTs: string) => FluidProductTotal[]) {
  const decisions = Object.fromEntries(items.map(item => [item.key, "stop" as const]))
  const tree = render(
    <EndCaseSheet
      visible
      onClose={() => {}}
      items={items}
      decisions={decisions}
      continueLabel="Finalise"
      onDecision={() => {}}
      onFinalize={onFinalize}
      fluidTotalsAt={fluidTotalsAt}
    />,
  )
  return { tree, onFinalize }
}

describe("EndCaseSheet fluid cleanup", () => {
  it("stops a bag with what was calculated and passes the total entered by hand on its own", async () => {
    const row = (name: string, ml: number): FluidProductTotal => ({ key: `${name.toLowerCase()}|`, name, category: "Crystalloids", calculatedMl: ml, manualMl: null, manualTs: null, countedMl: ml })
    // Stopped earlier in the case: it can be corrected here too.
    const rows = [row("Saline", 500), row("Gelatin", 250)]
    const stopFluid = vi.fn(async (_context?: EndCaseStopContext) => {})
    const { tree, onFinalize } = renderSheet([{
      key:"fluid-bag-1",
      label:"Saline",
      sublabel:"500 mL - fluid",
      color:"#06b6d4",
      fluidVolume:{ mode:"VOLUME", atEnd:() => 500 },
      onStop:stopFluid,
    }], vi.fn(), () => rows)

    act(() => tree.root.findByProps({ testID:"fluid-total-edit-gelatin|" }).props.onPress())
    const input = tree.root.findByProps({ testID:"fluid-total-editor-gelatin|" }).findByType(VitalStepper)
    expect(input.props.value).toBe(250)
    act(() => input.props.onChange(175))
    act(() => tree.root.findByProps({ testID:"fluid-total-done-gelatin|" }).props.onPress())
    expect(tree.root.findByProps({ testID:"fluid-total-value-gelatin|" }).props.children).toEqual([175, " mL"])
    expect(tree.root.findByProps({ testID:"fluid-total-value-saline|" }).props.children).toEqual([500, " mL"])

    await act(async () => {
      await tree.root.findByProps({ testID:"end-case-finalize" }).props.onPress()
    })

    expect(stopFluid).toHaveBeenCalledOnce()
    const context = stopFluid.mock.calls[0]?.[0]
    expect(context).toBeDefined()
    if (!context) throw new Error("Missing fluid stop context")
    expect(context).toEqual({
      endTs:expect.any(String),
      administeredVolumeMl:500,
    })
    expect(onFinalize).toHaveBeenCalledWith([], context.endTs, [{ row: rows[1], volumeMl: 175 }])
  })

  it("records a total typed and not confirmed with Done", async () => {
    const saline: FluidProductTotal = { key: "saline|", name: "Saline", category: "Crystalloids", calculatedMl: 500, manualMl: null, manualTs: null, countedMl: 500 }
    const { tree, onFinalize } = renderSheet([], vi.fn(), () => [saline])
    act(() => tree.root.findByProps({ testID:"fluid-total-edit-saline|" }).props.onPress())
    act(() => tree.root.findByProps({ testID:"fluid-total-editor-saline|" }).findByType(VitalStepper).props.onChange(650))
    await act(async () => { await tree.root.findByProps({ testID:"end-case-finalize" }).props.onPress() })
    expect(onFinalize).toHaveBeenCalledWith([], expect.any(String), [{ row: saline, volumeMl: 650 }])
  })

  // 1.4.9: only items marked "stop" get a stop, all at one end time. Items
  // continued postoperatively get none: the chart and every total stop at the end.
  // 10.8.0: a continued item stops on the record too, at the same end, marked as going on after the case.
  it("stops everything at one end time, marking what goes on after the case", async () => {
    const rateOneAtEnd = vi.fn(() => 25)
    const stopRateOne = vi.fn(async (_context?: EndCaseStopContext) => {})
    const stopRateTwo = vi.fn(async (_context?: EndCaseStopContext) => {})
    const stopAgent = vi.fn(async (_context?: EndCaseStopContext) => {})
    const stopInfusion = vi.fn(async (_context?: EndCaseStopContext) => {})
    const items: EndCaseCleanupItem[] = [
      { key:"fluid-rate-1", label:"Ringer", sublabel:"50 mL/h - fluid", color:"#06b6d4",
        fluidVolume:{ mode:"RATE", atEnd:rateOneAtEnd }, onStop:stopRateOne },
      { key:"fluid-rate-2", label:"Glucose", sublabel:"70 mL/h - fluid", color:"#0ea5e9",
        fluidVolume:{ mode:"RATE", atEnd:vi.fn(() => 35) }, onStop:stopRateTwo },
      { key:"agent-sevoflurane", label:"Sevoflurane", sublabel:"Volatile - inhalational", color:"#a855f7", onStop:stopAgent },
      { key:"inf-1", label:"Propofol", sublabel:"6 mg/kg/h - infusion", color:"#3b82f6", onStop:stopInfusion },
    ]
    const onFinalize = vi.fn()
    const tree = render(
      <EndCaseSheet
        visible
        onClose={() => {}}
        items={items}
        decisions={{
          "fluid-rate-1":"stop",
          "fluid-rate-2":"continue",
          "agent-sevoflurane":"continue",
          "inf-1":"stop",
        }}
        continueLabel="Finalise"
        onDecision={() => {}}
        onFinalize={onFinalize}
      />,
    )
    // A continued fluid has no "actual volume" box: nothing is stopped for it.
    expect(tree.root.findAllByProps({ testID:"end-case-fluid-actual-fluid-rate-2" })).toHaveLength(0)

    await act(async () => {
      await tree.root.findByProps({ testID:"end-case-finalize" }).props.onPress()
    })

    const fluidContext = stopRateOne.mock.calls[0]?.[0]
    const infusionContext = stopInfusion.mock.calls[0]?.[0]
    if (!fluidContext || !infusionContext) throw new Error("Missing stop context")
    expect(fluidContext.endTs).toBe(infusionContext.endTs)
    expect(fluidContext.administeredVolumeMl).toBe(25)
    expect(rateOneAtEnd).toHaveBeenCalledWith(fluidContext.endTs)
    expect(stopRateTwo).toHaveBeenCalledWith(expect.objectContaining({ endTs: fluidContext.endTs, continuesAfterEnd: true }))
    expect(stopAgent).toHaveBeenCalledWith(expect.objectContaining({ endTs: fluidContext.endTs, continuesAfterEnd: true }))
    expect(fluidContext.continuesAfterEnd).toBeUndefined()
    expect(onFinalize).toHaveBeenCalledWith([
      "Glucose (70 mL/h - fluid)",
      "Sevoflurane (Volatile - inhalational)",
    ], fluidContext.endTs, [])
  })

  it("cannot finalise while an entry lies after the end", () => {
    const onResolveAfterEnd = vi.fn()
    const tree = render(
      <EndCaseSheet
        visible
        onClose={() => {}}
        items={[]}
        afterEnd={[
          { id:"planned-1", kind:"after_end", label:"Ondansetron 4 mg", time:"23:30", color:"#f59e0b" },
          { id:"stop-1", kind:"unconfirmed_stop", label:"Remifentanil stop", time:"23:15", color:"#3b82f6" },
        ]}
        onResolveAfterEnd={onResolveAfterEnd}
        decisions={{}}
        continueLabel="Finalise"
        onDecision={() => {}}
        onFinalize={vi.fn()}
      />,
    )
    expect(tree.root.findByProps({ testID:"end-case-finalize" }).props.disabled).toBe(true)
    act(() => { tree.root.findByProps({ testID:"end-case-after-end-delete-planned-1" }).props.onPress() })
    expect(onResolveAfterEnd).toHaveBeenCalledWith("planned-1", "did_not_happen")
    // An unconfirmed stop is answered with its own two answers (9.13.0).
    act(() => { tree.root.findByProps({ testID:"attention-still-running-stop-1" }).props.onPress() })
    expect(onResolveAfterEnd).toHaveBeenCalledWith("stop-1", "still_running")
  })

  it("sends the pump total a TCI infusion was stopped with (2026-10-19)", async () => {
    const stopInfusion = vi.fn(async (_context?: EndCaseStopContext) => {})
    const { tree } = renderSheet([{ key: "inf-p", label: "Propofol", sublabel: "Ce 4 mcg/mL - infusion", color: "#3b82f6", pumpTotal: { amountUnit: "mg" }, onStop: stopInfusion }])
    const field = tree.root.findByType(PumpTotalField)
    act(() => field.props.onChange({ value: 61.5, unit: "mL" }))
    await act(async () => { await tree.root.findByProps({ testID: "end-case-finalize" }).props.onPress() })
    expect(stopInfusion).toHaveBeenCalledWith({ endTs: expect.any(String), pump: { value: 61.5, unit: "mL" } })
  })
})

describe("End at (10.1.0)", () => {
  // The tests step the end date back to the case's start day, at most ten steps. Against today's date that
  // stopped being enough after 2026-11-08, so the day they run on is fixed (only Date, not the timers).
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-10-30T12:00:00.000Z"))
  })
  afterEach(() => { vi.useRealTimers() })

  it("ends a case charted after the fact at the time chosen, never before its start", async () => {
    const onFinalize = vi.fn()
    const tree = render(
      <EndCaseSheet
        visible
        onClose={() => {}}
        items={[]}
        decisions={{}}
        continueLabel="Finalise"
        onDecision={() => {}}
        onFinalize={onFinalize}
        startedAt={new Date("2026-10-29T07:00:00.000Z")}
        timeZone="Europe/Sofia"
      />,
    )
    const byId = (id: string) => tree.root.findAll(node => node.props?.testID === id)[0]!
    act(() => { byId("end-case-mode-at").props.onPress() })
    // Back to the start's day, then a time before the start: refused, and nothing ends.
    for (let i = 0; i < 10; i += 1) {
      const back = tree.root.findAll(node => node.props?.accessibilityLabel === "timingEndDate: −1")[0]
      if (!back || back.props.disabled) break
      act(() => { back.props.onPress() })
    }
    setWheel(tree as never, "0830")
    expect(byId("end-case-at-error")).toBeDefined()
    await act(async () => { await byId("end-case-finalize").props.onPress() })
    expect(onFinalize).not.toHaveBeenCalled()
    setWheel(tree as never, "1100")
    await act(async () => { await byId("end-case-finalize").props.onPress() })
    expect(onFinalize).toHaveBeenCalledWith([], "2026-10-29T09:00:00.000Z", [])
  })

  it("tells the screen the end chosen, so entries after it are asked about before ending", () => {
    const onChosenEnd = vi.fn()
    const tree = render(
      <EndCaseSheet
        visible
        onClose={() => {}}
        items={[]}
        decisions={{}}
        continueLabel="Finalise"
        onDecision={() => {}}
        onFinalize={() => {}}
        startedAt={new Date("2026-10-29T07:00:00.000Z")}
        timeZone="Europe/Sofia"
        onChosenEnd={onChosenEnd}
      />,
    )
    const byId = (id: string) => tree.root.findAll(node => node.props?.testID === id)[0]!
    expect(onChosenEnd).toHaveBeenLastCalledWith(null)
    act(() => { byId("end-case-mode-at").props.onPress() })
    for (let i = 0; i < 10; i += 1) {
      const back = tree.root.findAll(node => node.props?.accessibilityLabel === "timingEndDate: −1")[0]
      if (!back || back.props.disabled) break
      act(() => { back.props.onPress() })
    }
    setWheel(tree as never, "1100")
    expect(onChosenEnd).toHaveBeenLastCalledWith("2026-10-29T09:00:00.000Z")
    // A time before the start is no end at all.
    setWheel(tree as never, "0830")
    expect(onChosenEnd).toHaveBeenLastCalledWith(null)
    act(() => { byId("end-case-mode-now").props.onPress() })
    expect(onChosenEnd).toHaveBeenLastCalledWith(null)
  })
})

describe("a case started days back asks for its end (10.9.0)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-10-30T12:00:00.000Z"))
  })
  afterEach(() => { vi.useRealTimers() })

  const sheet = (asked: boolean, onFinalize = vi.fn()) => render(
    <EndCaseSheet
      visible
      onClose={() => {}}
      items={[]}
      decisions={{}}
      continueLabel="Finalise"
      onDecision={() => {}}
      onFinalize={onFinalize}
      startedAt={new Date("2026-10-27T07:00:00.000Z")}
      timeZone="Europe/Sofia"
      asked={asked}
    />,
  )
  const byId = (tree: ReturnType<typeof sheet>, id: string) => tree.root.findAll(node => node.props?.testID === id)[0]

  it("opens on a given end, on the start's own day and time, and says it is a question", () => {
    const tree = sheet(true)
    expect(byId(tree, "end-case-asked")).toBeDefined()
    expect(byId(tree, "end-case-at")).toBeDefined()
    // 07:00 UTC is 09:00 in Sofia (UTC+2 on 27 Oct); the time field starts on it.
    expect(wheelTime(tree as never)).toBe("09:00")
  })

  it("shows how long the case lasted for the end typed", () => {
    const tree = sheet(true)
    setWheel(tree as never, "1145")
    const text = JSON.stringify(byId(tree, "end-case-duration")!.props.children)
    expect(text).toContain("2 h 45 min")
  })

  it("ends the case at the typed time on the start's day", async () => {
    const onFinalize = vi.fn()
    const tree = sheet(true, onFinalize)
    setWheel(tree as never, "1145")
    await act(async () => { await byId(tree, "end-case-finalize")!.props.onPress() })
    expect(onFinalize).toHaveBeenCalledWith([], "2026-10-27T09:45:00.000Z", [])
  })

  it("does not ask or open on a given end when the sheet was opened the ordinary way", () => {
    const tree = sheet(false)
    expect(byId(tree, "end-case-asked")).toBeUndefined()
    expect(byId(tree, "end-case-at")).toBeUndefined()
  })
})
