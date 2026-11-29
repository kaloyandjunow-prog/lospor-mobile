import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { StartAtSheet } from "./StartAtSheet"
import { startInstantForEntry } from "@/lib/intraop-timing"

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


vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "en", tc: (key: string) => key }) }))
vi.mock("@/theme/shade", () => ({ useShade: () => (hex: string) => hex }))
vi.mock("@/theme/colors", () => ({ colors: {}, useShade: () => (hex: string) => hex }))
vi.mock("./Sheet", () => ({ Sheet: ({ children }: { children: React.ReactNode }) => <>{children}</> }))

const SOFIA = "Europe/Sofia"
// 16 Oct 2026, 10:00 in Sofia.
const NOW = new Date("2026-10-16T07:00:00Z")

describe("where a typed start time lands", () => {
  it("left at today, a past time is today and a time ahead of now is yesterday", () => {
    expect(startInstantForEntry(NOW, "08:30", null, SOFIA)?.toISOString()).toBe("2026-10-16T05:30:00.000Z")
    expect(startInstantForEntry(NOW, "08:30", "2026-10-16", SOFIA)?.toISOString()).toBe("2026-10-16T05:30:00.000Z")
    expect(startInstantForEntry(NOW, "23:00", null, SOFIA)?.toISOString()).toBe("2026-10-15T20:00:00.000Z")
  })

  it("a stepped day places the time on that day, even a later clock time", () => {
    expect(startInstantForEntry(NOW, "23:00", "2026-10-13", SOFIA)?.toISOString()).toBe("2026-10-13T20:00:00.000Z")
  })
})

// The Start at sheet took only HH:MM, so a case could start only today or
// yesterday, though the Time tab steps two weeks back.
describe("the Start at sheet on the PWA", () => {
  const sheet = (onDayChange = vi.fn()) => render(
    <StartAtSheet visible value="08:30" onClose={() => {}} onChange={() => {}}
      dayKey="2026-10-16" todayKey="2026-10-16" onDayChange={onDayChange} onStart={() => {}} />,
  )

  it("offers the start date, from today back", () => {
    const onDayChange = vi.fn()
    const tree = sheet(onDayChange)
    const stepper = tree.root.find(node => node.props.testID === "intraop-start-at-day" && typeof node.type !== "string")
    expect(stepper.props).toMatchObject({ value: "2026-10-16", max: "2026-10-16", min: "2026-10-02" })
    const back = stepper.findAll(node => node.props.accessibilityRole === "button" && typeof node.props.onPress === "function" && typeof node.type !== "string")[0]!
    act(() => { back.props.onPress() })
    expect(onDayChange).toHaveBeenCalledWith("2026-10-15")
  })
})

describe("the time of the Start at sheet (10.9.0)", () => {
  const find = (tree: ReturnType<typeof render>, id: string) => tree.root.findAll(node => node.props?.testID === id)[0]
  it("is chosen on the wheel, with its hours and minutes, and gives the time shown", () => {
    const onChange = vi.fn()
    const onStart = vi.fn()
    const tree = render(
      <StartAtSheet visible value="08:30" onClose={() => {}} onChange={onChange}
        dayKey="2026-10-16" todayKey="2026-10-16" onDayChange={() => {}} onStart={onStart} />,
    )
    expect(find(tree, "time-wheel-hours")).toBeDefined()
    expect(find(tree, "time-wheel-minutes")).toBeDefined()
    // The wheel's own field shows the time; a typed 0945 reaches the caller as 09:45.
    expect(wheelTime(tree as never)).toBe("08:30")
    setWheel(tree as never, "0945")
    // Each wheel gives the time it makes with the other as it stands (the sheet is held by its caller).
    expect(onChange).toHaveBeenCalledWith("09:30")
    expect(onChange).toHaveBeenCalledWith("08:45")
  })
})

describe("the day the sheet's start lands on", () => {
  it("is today until stepped, and stepping back to today clears it", async () => {
    const { startAtDayProps } = await import("@/lib/intraop-timing")
    const setStartAtDayKey = vi.fn()
    const props = (startAtDayKey: string | null) => startAtDayProps(startAtDayKey, "2026-10-16", setStartAtDayKey)
    expect(props(null).dayKey).toBe("2026-10-16")
    expect(props("2026-10-12").dayKey).toBe("2026-10-12")
    props("2026-10-12").onDayChange("2026-10-16")
    expect(setStartAtDayKey).toHaveBeenLastCalledWith(null)
    props(null).onDayChange("2026-10-13")
    expect(setStartAtDayKey).toHaveBeenLastCalledWith("2026-10-13")
  })
})
