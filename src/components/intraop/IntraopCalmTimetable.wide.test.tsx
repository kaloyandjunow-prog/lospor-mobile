import React from "react"
import { act } from "react-test-renderer"
import { beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ tc: (key: string) => key, t: (key: string) => key, language: "en" }) }))
import { render } from "@/test/render"
import type { LogEvent } from "@/lib/intraop-log-event"
import { buildRowSummary } from "@/lib/intraop-running"
import type { IntraopCalmTimetable as CalmTimetable } from "./IntraopCalmTimetable"
import type { LaneRowData } from "./IntraopLaneView"

const START = new Date(Date.UTC(2026, 11, 28, 8, 0))
const events = Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, ts: START.toISOString(), type: "drug", name: `Drug ${i}` }) as LogEvent)
const rowOf = (rowEvents: LogEvent[]): LaneRowData =>
  ({ vital: undefined, rowEvents, running: [], boluses: [], summary: buildRowSummary(undefined, rowEvents, event => event.name!) }) as LaneRowData

let IntraopCalmTimetable: typeof CalmTimetable
beforeAll(async () => {
  // The shared react-native stand-in has no FlatList; one that renders every row is enough here.
  const shared = await import("react-native")
  vi.doMock("react-native", () => ({
    ...shared,
    FlatList: ({ data, renderItem, ...rest }: { data: number[]; renderItem: (info: { item: number; index: number }) => React.ReactNode }) =>
      React.createElement("FlatList", rest, data.map((item, index) => React.createElement(React.Fragment, { key: item }, renderItem({ item, index })))),
  }))
  ;({ IntraopCalmTimetable } = await import("./IntraopCalmTimetable"))
})

function table() {
  const onScroll = vi.fn()
  const onSetExpandedRow = vi.fn()
  const cols = [0, 1, 2, 3]
  const rows = new Map(cols.map(col => [col, rowOf(col < 2 ? events : [])]))
  const props = {
    screenWidth: 390, chartRows: cols, rowHeight: 60, chartStart: START, currentCol: 3, nowSlotPercent: 50, rows, runningByCol: new Map(), lanes: [],
    labDrawsByCol: new Map(), listRef: { current: null }, onScroll, scrollEventThrottle: 16, expandedRow: null, onSetExpandedRow, log: events,
    eventText: (event: LogEvent) => event.name!, gasRunning: false, isWatching: false, onQuickAdd: vi.fn(),
  } as unknown as React.ComponentProps<typeof CalmTimetable>
  const tree = render(<IntraopCalmTimetable {...props} />)
  const count = (id: string) => tree.root.findAll(node => node.props?.testID === id && typeof node.type === "string").length
  return {
    onScroll, onSetExpandedRow, count,
    tap: (id: string) => act(() => { tree.root.findAll(node => node.props?.testID === id && node.props.onPress)[0]!.props.onPress() }),
    scroll: (y: number) => act(() => {
      tree.root.findByType("FlatList" as never).props.onScroll({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 1000 }, layoutMeasurement: { width: 390, height: 600 } } })
    }),
  }
}

describe("a row tapped wide (10.20.0)", () => {
  it("names everything on the first tap and opens its panel on the second", () => {
    const { tap, count, onSetExpandedRow } = table()
    expect(count("timetable-row-wide-entry")).toBe(0)
    tap("timetable-row-0")
    expect(count("timetable-row-wide-entry")).toBe(10)
    expect(onSetExpandedRow).not.toHaveBeenCalled()
    tap("timetable-row-0")
    expect(onSetExpandedRow).toHaveBeenCalledWith(0)
  })

  it("only folds when another row is tapped", () => {
    const { tap, count, onSetExpandedRow } = table()
    tap("timetable-row-0")
    tap("timetable-row-1")
    expect(count("calm-row-wide")).toBe(0)
    tap("timetable-row-1")
    expect(count("calm-row-wide")).toBe(1)
    expect(onSetExpandedRow).not.toHaveBeenCalled()
  })

  it("opens the panel at once for a row with nothing in it", () => {
    const { tap, onSetExpandedRow } = table()
    tap("timetable-row-now")
    expect(onSetExpandedRow).toHaveBeenCalledWith(3)
  })

  it("folds as the list is scrolled, and never lets the header count on its height", () => {
    const { tap, scroll, count, onScroll } = table()
    tap("timetable-row-0")
    scroll(40)
    expect(count("calm-row-wide")).toBe(1)
    expect(onScroll.mock.lastCall![0].nativeEvent.contentSize.height).toBeLessThan(1000)
    for (let y = 60; y <= 400; y += 20) scroll(y % 80)
    expect(count("calm-row-wide")).toBe(0)
    scroll(10)
    expect(onScroll.mock.lastCall![0].nativeEvent.contentSize.height).toBe(1000)
  })
})
