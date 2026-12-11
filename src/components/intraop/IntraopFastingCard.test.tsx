import React from "react"
import { describe, expect, it } from "vitest"
import { render } from "@/test/render"
import { IntraopFastingCard } from "./IntraopFastingCard"
import type { IntraopPreopSummary } from "@/lib/intraop-preop-summary"

const ZONE = "Europe/Sofia"
const has = (tree: ReturnType<typeof render>, testID: string) => tree.root.findAll(node => node.props.testID === testID).length > 0
const text = (tree: ReturnType<typeof render>, testID: string) =>
  tree.root.findAll(node => node.props.testID === testID).map(node => [node.props.children].flat(3).join("")).join("")

describe("nil by mouth on the PWA intraop record (10.14.0)", () => {
  it("warns of a full stomach and marks an intake not fasted from at the start of surgery", () => {
    const preop = {
      emergencySurgery: true,
      fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T04:00:00.000Z" }, { category: "FATTY_MEAL", lastAt: "2026-12-11T04:00:00.000Z" }],
    } as IntraopPreopSummary
    const tree = render(<IntraopFastingCard preop={preop} language="bg" timezone={ZONE} surgeryStart={new Date("2026-12-11T07:00:00.000Z")} />)
    expect(has(tree, "intraop-full-stomach")).toBe(true)
    expect(text(tree, "intraop-fasted-FATTY_MEAL")).toContain("не е на гладно при началото на операцията")
    expect(text(tree, "intraop-fasted-CLEAR_FLUIDS")).not.toContain("не е на гладно")
  })

  it("shows an adult's order as clock times", () => {
    const tree = render(<IntraopFastingCard preop={{ adultFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }] } as IntraopPreopSummary} language="en" timezone={ZONE} surgeryStart={new Date("2026-12-11T08:00:00.000Z")} />)
    expect(has(tree, "intraop-npo-clock")).toBe(true)
    expect(has(tree, "intraop-full-stomach")).toBe(false)
  })

  it("shows nothing when there is no fasting on record", () => {
    const tree = render(<IntraopFastingCard preop={{} as IntraopPreopSummary} language="en" timezone={ZONE} />)
    expect(has(tree, "intraop-fasting")).toBe(false)
  })
})
