import { describe, expect, it, vi } from "vitest"
import { createIdleGuard } from "./tablet-activity"

const MINUTE = 60_000

function guard(stored: { at: number; minutes: number | null } | null, startAt: number) {
  let now = startAt
  const onExpired = vi.fn()
  const save = vi.fn()
  const made = createIdleGuard({ stored, now: () => now, onExpired, save })
  return { ...made, onExpired, save, at: (time: number) => { now = time } }
}

describe("a registered tablet left alone", () => {
  it("signs out on the touch that wakes it, and does not count that touch as activity", () => {
    const g = guard(null, 0)
    g.setMinutes(15)
    g.at(120 * MINUTE) // asleep: no timer ran
    g.touch()
    expect(g.onExpired).toHaveBeenCalledTimes(1)
    g.touch()
    g.check()
    expect(g.onExpired).toHaveBeenCalledTimes(1)
    expect(g.save.mock.calls.every(([activity]) => activity.at === 0)).toBe(true)
  })

  it("remembers the last touch over a reload, and knows the limit before the server answers", () => {
    const g = guard({ at: 0, minutes: 15 }, 20 * MINUTE)
    g.check()
    expect(g.onExpired).toHaveBeenCalledTimes(1)
  })

  it("keeps someone who is working signed in", () => {
    const g = guard({ at: 0, minutes: 15 }, 10 * MINUTE)
    g.check()
    g.touch()
    g.at(24 * MINUTE)
    g.check()
    expect(g.onExpired).not.toHaveBeenCalled()
    expect(g.save).toHaveBeenCalledWith({ at: 10 * MINUTE, minutes: 15 })
  })

  it("starts from now after a new sign-in, which leaves nothing stored", () => {
    const g = guard(null, 500 * MINUTE)
    g.setMinutes(15)
    g.check()
    expect(g.onExpired).not.toHaveBeenCalled()
  })

  it("does not write to storage on every touch", () => {
    const g = guard(null, 0)
    const before = g.save.mock.calls.length
    for (let second = 1; second <= 9; second++) { g.at(second * 1000); g.touch() }
    expect(g.save.mock.calls.length).toBe(before)
    g.at(10_000)
    g.touch()
    expect(g.save.mock.calls.length).toBe(before + 1)
  })

  it("never signs out while the hospital has set no idle time", () => {
    const g = guard({ at: 0, minutes: null }, 1000 * MINUTE)
    g.check()
    g.touch()
    expect(g.onExpired).not.toHaveBeenCalled()
  })
})
