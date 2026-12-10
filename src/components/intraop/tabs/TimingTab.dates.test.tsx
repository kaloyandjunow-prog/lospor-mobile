import React from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { TimingTab } from "./TimingTab"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "en" }) }))
vi.mock("@/theme/shade", () => ({ useShade: () => (hex: string) => hex }))
// No case id: the notes box (CaseNotesField, tested on its own) stays out.
vi.mock("expo-router", () => ({ useLocalSearchParams: () => ({}) }))

const SOFIA = "Europe/Sofia"
// 16 Oct 2026, 10:00 in Sofia.
const NOW = new Date("2026-10-16T07:00:00Z")

function tab(props: Partial<React.ComponentProps<typeof TimingTab>>) {
  const saveTiming = vi.fn()
  const tree = render(
    <TimingTab
      caseMonthYear="" setCaseMonthYear={() => {}}
      caseStartTime="" setCaseStartTime={() => {}}
      caseEndTime="" setCaseEndTime={() => {}}
      caseEndNextDay={false} setCaseEndNextDay={() => {}}
      timingSaving={false} saveTiming={saveTiming}
      startRef={{ current: null }} endedAtRef={{ current: null }}
      caseTimezone={SOFIA} tc={key => key}
      {...props}
    />,
  )
  return { tree, saveTiming }
}

const stepper = (tree: ReturnType<typeof render>, id: string) => tree.root.find(node => node.props.testID === id && typeof node.type !== "string")
const arrows = (tree: ReturnType<typeof render>, id: string) =>
  stepper(tree, id).findAll(node => node.props.accessibilityRole === "button" && typeof node.props.onPress === "function" && typeof node.type !== "string")
const press = (tree: ReturnType<typeof render>, id: string) =>
  act(() => { tree.root.find(node => node.props.testID === id && typeof node.props.onPress === "function").props.onPress() })
const has = (tree: ReturnType<typeof render>, id: string) => tree.root.findAll(node => node.props?.testID === id).length > 0
const textOf = (tree: ReturnType<typeof render>, id: string) => stepper(tree, id).findAll(node => typeof node.type === "string").flatMap(node => [node.props.children].flat()).filter(child => typeof child === "string").join(" ")

describe("the date beside the start and end of surgery on the PWA", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW) })
  afterEach(() => { vi.useRealTimers() })

  it("starts at today, and sends a stepped start date with the time", () => {
    const { tree, saveTiming } = tab({})
    // As on the web: one Start case button; the card it opens holds Start now, the date and the wheel.
    expect(has(tree, "intraop-start-popover")).toBe(false)
    press(tree, "intraop-start-case")
    expect(textOf(tree, "intraop-start-day")).toContain("Today")
    act(() => { arrows(tree, "intraop-start-day")[0]!.props.onPress() })
    act(() => { arrows(tree, "intraop-start-day")[0]!.props.onPress() })
    expect(JSON.stringify(tree.toJSON())).toContain("Wed 14.10")
    // The wheel opens on now (10:00); confirming sends the stepped date with the time.
    press(tree, "intraop-start-confirm")
    expect(saveTiming).toHaveBeenLastCalledWith({ startTime: "10:00", startDayKey: "2026-10-14" })
    expect(has(tree, "intraop-start-popover")).toBe(false)
  })

  it("Start now starts at now and closes the card", () => {
    const { tree, saveTiming } = tab({})
    press(tree, "intraop-start-case")
    press(tree, "intraop-start-now")
    expect(saveTiming).toHaveBeenLastCalledWith({ startTime: "10:00" })
    expect(has(tree, "intraop-start-popover")).toBe(false)
  })

  it("offers End case only once the case is started, so an end can never hide Start case", () => {
    const { tree } = tab({})
    expect(has(tree, "intraop-start-case")).toBe(true)
    expect(has(tree, "intraop-end-case")).toBe(false)
    const started = tab({ caseStartTime: "08:00", startRef: { current: new Date("2026-10-16T05:00:00Z") } })
    expect(has(started.tree, "intraop-end-case")).toBe(true)
  })

  it("offers Start case on a case saved with an end and no start", () => {
    const { tree } = tab({ caseEndTime: "10:00" })
    expect(has(tree, "intraop-start-case")).toBe(true)
  })

  it("a start 12 hours back or more opens the end card and asks whether the case has ended", () => {
    const { tree } = tab({})
    press(tree, "intraop-start-case")
    act(() => { arrows(tree, "intraop-start-day")[0]!.props.onPress() })
    press(tree, "intraop-start-confirm")
    expect(has(tree, "intraop-end-popover")).toBe(true)
    expect(has(tree, "intraop-end-asked")).toBe(true)
  })

  it("shows a started case's start as a locked badge, with no way to change it", () => {
    const { tree } = tab({ caseStartTime: "08:00", startRef: { current: new Date("2026-10-16T05:00:00Z") } })
    expect(has(tree, "intraop-start-locked")).toBe(true)
    expect(has(tree, "intraop-start-case")).toBe(false)
  })

  it("shows the date of a started case, and moves the end by days", () => {
    const { tree, saveTiming } = tab({
      caseStartTime: "22:40", caseEndTime: "23:50",
      startRef: { current: new Date("2026-10-15T19:40:00Z") },
      endedAtRef: { current: new Date("2026-10-15T20:50:00Z") },
    })
    expect(JSON.stringify(tree.toJSON())).toContain("Thu 15.10 · ")
    act(() => { arrows(tree, "intraop-end-day")[1]!.props.onPress() })
    // The case has ended: moving its end asks why before anything is saved (10.1.0).
    expect(saveTiming).not.toHaveBeenCalled()
    act(() => { tree.root.findAll(node => node.props?.testID === "end-correction-WRONG_TIME_ENTERED")[0]!.props.onPress() })
    expect(saveTiming).toHaveBeenLastCalledWith({ endTime: "23:50", endDayOffset: 1, endCorrectionReason: "WRONG_TIME_ENTERED" })
  })

  it("keeps the saved end when no reason is given", () => {
    const { tree, saveTiming } = tab({
      caseStartTime: "22:40", caseEndTime: "23:50",
      startRef: { current: new Date("2026-10-15T19:40:00Z") },
      endedAtRef: { current: new Date("2026-10-15T20:50:00Z") },
    })
    act(() => { arrows(tree, "intraop-end-day")[1]!.props.onPress() })
    act(() => { tree.root.findAll(node => node.props?.testID === "end-correction-cancel")[0]!.props.onPress() })
    expect(saveTiming).not.toHaveBeenCalled()
    expect(tree.root.findAll(node => node.props?.testID === "end-correction-reasons")).toHaveLength(0)
  })
})

describe("ending a running case from the Time tab", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW) })
  afterEach(() => { vi.useRealTimers() })
  // Started at 08:00 in Sofia, running at 10:00.
  const running = (extra: Partial<React.ComponentProps<typeof TimingTab>> = {}) => {
    const onEndCase = vi.fn()
    const result = tab({ caseStartTime: "08:00", startRef: { current: new Date("2026-10-16T05:00:00Z") }, onEndCase, ...extra })
    return { ...result, onEndCase }
  }
  // The end chip opens the card on the end's time; Confirm gives that time.
  const pick = (tree: ReturnType<typeof render>) => {
    press(tree, "intraop-end-time")
    press(tree, "intraop-end-confirm")
  }

  it("Now opens End case, which stops or continues what runs, instead of saving a bare end", () => {
    const { tree, saveTiming, onEndCase } = running()
    press(tree, "intraop-end-case")
    press(tree, "intraop-end-now")
    expect(onEndCase).toHaveBeenCalledWith(null)
    expect(saveTiming).not.toHaveBeenCalled()
  })

  it("with a planned end tomorrow, an end time passed today ends the case today", () => {
    const { tree, onEndCase } = running({ caseEndTime: "09:30", endedAtRef: { current: new Date("2026-10-17T06:30:00Z") } })
    pick(tree)
    expect(onEndCase).toHaveBeenCalledWith({ dayKey: "2026-10-16", hhmm: "09:30" })
  })

  it("an end time that has come opens End case on that time", () => {
    const { tree, saveTiming, onEndCase } = running({ caseEndTime: "09:30" })
    pick(tree)
    expect(onEndCase).toHaveBeenCalledWith({ dayKey: "2026-10-16", hhmm: "09:30" })
    expect(saveTiming).not.toHaveBeenCalled()
  })

  it("an end still ahead stays a planned end, and the case keeps running", () => {
    const { tree, saveTiming, onEndCase } = running({ caseEndTime: "11:30" })
    pick(tree)
    expect(onEndCase).not.toHaveBeenCalled()
    expect(saveTiming).toHaveBeenLastCalledWith({ endTime: "11:30" })
  })

  it("the end card shows the length the chosen end gives, and an end at the start cannot be confirmed", () => {
    const { tree } = running({ caseEndTime: "09:30" })
    press(tree, "intraop-end-time")
    expect(textOf(tree, "intraop-end-duration")).toContain("1")
    const disabled = () => tree.root.find(node => node.props.testID === "intraop-end-confirm" && typeof node.props.onPress === "function").props.disabled
    expect(disabled()).toBe(false)
    // An end chip opened on the start's own time is no end.
    const start = running({ caseEndTime: "08:00" })
    press(start.tree, "intraop-end-time")
    expect(start.tree.root.find(node => node.props.testID === "intraop-end-confirm" && typeof node.props.onPress === "function").props.disabled).toBe(true)
  })
})
