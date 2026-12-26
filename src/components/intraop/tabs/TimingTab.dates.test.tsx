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

  it("leads to the timeline after Start now, and not after a start entered for earlier", () => {
    const onStarted = vi.fn()
    const later = tab({ onStarted })
    press(later.tree, "intraop-start-case")
    press(later.tree, "intraop-start-confirm")
    expect(onStarted).not.toHaveBeenCalled()
    const now = tab({ onStarted })
    press(now.tree, "intraop-start-case")
    press(now.tree, "intraop-start-now")
    expect(now.saveTiming).toHaveBeenCalledWith({ startTime: "10:00" })
    expect(onStarted).toHaveBeenCalledTimes(1)
  })

  it("a tab left open over midnight starts on the new day, not the day it was opened", () => {
    vi.setSystemTime(new Date("2026-10-16T20:50:00Z")) // 23:50 in Sofia
    const { tree, saveTiming } = tab({})
    vi.setSystemTime(new Date("2026-10-16T21:10:00Z")) // 00:10, 17 Oct
    press(tree, "intraop-start-case")
    expect(textOf(tree, "intraop-start-day")).toContain("Today")
    press(tree, "intraop-start-confirm")
    // No day: the server clock's today, as Start now and the web do.
    expect(saveTiming).toHaveBeenLastCalledWith({ startTime: "00:10" })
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

  it("a start that did not save is not locked: Start case is offered again", () => {
    const { tree } = tab({ caseStartTime: "08:00", startRef: { current: null } })
    expect(has(tree, "intraop-start-locked")).toBe(false)
    expect(has(tree, "intraop-start-case")).toBe(true)
    const saving = tab({ caseStartTime: "08:00", startRef: { current: null }, timingSaving: true })
    expect(has(saving.tree, "intraop-start-locked")).toBe(true)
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
    expect(saveTiming).toHaveBeenLastCalledWith({ endTime: "11:30", endDayOffset: 0 })
  })

  it("moves a planned end still ahead without asking why", () => {
    const { tree, saveTiming } = running({ caseEndTime: "12:00", endedAtRef: { current: new Date("2026-10-16T08:30:00Z") } })
    // Planned for 11:30; moved to 12:00 it saves at once, with no reasons.
    pick(tree)
    expect(saveTiming).toHaveBeenLastCalledWith({ endTime: "12:00", endDayOffset: 0 })
    expect(has(tree, "end-correction-reasons")).toBe(false)
  })

  it("stepping a planned end back to a day that has come ends the case through End case", () => {
    // Planned for 09:30 tomorrow; stepped back a day it is 09:30 today, which has passed.
    const { tree, saveTiming, onEndCase } = running({ caseEndTime: "09:30", endedAtRef: { current: new Date("2026-10-17T06:30:00Z") } })
    act(() => { arrows(tree, "intraop-end-day")[0]!.props.onPress() })
    expect(onEndCase).toHaveBeenCalledWith({ dayKey: "2026-10-16", hhmm: "09:30" })
    expect(saveTiming).not.toHaveBeenCalled()
  })

  it("the length shown for an end is the length saved: an end on the saved end's day", () => {
    // Start 22:00 yesterday, saved end 01:00 today; the card on 23:30 shows 25 h 30 min and Confirm saves that same day.
    const { tree, saveTiming } = tab({
      caseStartTime: "22:00", startRef: { current: new Date("2026-10-15T19:00:00Z") },
      caseEndTime: "23:30", endedAtRef: { current: new Date("2026-10-15T22:00:00Z") },
    })
    press(tree, "intraop-end-time")
    expect(JSON.stringify(tree.root.find(node => node.props.testID === "intraop-end-duration").props.children)).toContain("25 h 30 min")
    press(tree, "intraop-end-confirm")
    const reason = tree.root.findAll(node => typeof node.props.testID === "string" && /^end-correction-(?!cancel|reasons)/.test(node.props.testID) && typeof node.props.onPress === "function")[0]!
    act(() => { reason.props.onPress() })
    expect(saveTiming).toHaveBeenLastCalledWith(expect.objectContaining({ endTime: "23:30", endDayOffset: 1 }))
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
