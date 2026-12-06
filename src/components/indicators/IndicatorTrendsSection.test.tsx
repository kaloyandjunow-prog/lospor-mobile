import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import {
  DEFAULT_INDICATOR_CONFIG, indicatorTrends, summarizeCaseIndicators, TREND_FIGURES,
  type CaseIndicatorInput, type IndicatorRow,
} from "@lospor/core/indicators"

vi.mock("react-native-svg", () => ({ __esModule: true, default: () => null, Line: () => null, Path: () => null, Rect: () => null, Text: () => null }))
vi.mock("@/components/intraop/Sheet", () => ({
  Sheet: ({ visible, title, children }: { visible: boolean; title: string; children: React.ReactNode }) => visible ? <>{title}{children}</> : null,
}))

import { IndicatorTrendsSection, trendText } from "./IndicatorTrendsSection"

const empty = { vitals: [], drugs: [], fluids: [], agents: [], infusions: [], gasSettings: [] }
function row(day: string): IndicatorRow {
  const start = new Date(`${day}T08:00:00Z`)
  const input: CaseIndicatorInput = {
    status: "COMPLETE", clinicalMode: "ADULT", startedAt: start, endedAt: new Date(start.getTime() + 60 * 60_000), timezone: "Europe/Sofia",
    finalizedAt: new Date(start.getTime() + 2 * 3600_000), autoEndedAt: null, ageDays: 50 * 365, sex: "MALE", weightKg: 80, heightCm: 180,
    asa: "II", apfel: 2, procedure: "Cholecystectomy", techniques: ["GENERAL_BALANCED"], airwayDevice: null, airwayTools: [], cormackLehane: null,
    complications: [], postop: null, timetable: empty, missing: [],
  }
  return { ...summarizeCaseIndicators(input, DEFAULT_INDICATOR_CONFIG), caseId: day, theatreId: null, theatreName: null, assigneeId: "me" }
}

const rows = [...Array.from({ length: 6 }, (_, i) => row(`2025-11-0${i + 1}`)), ...Array.from({ length: 7 }, (_, i) => row(`2026-02-0${i + 1}`))]
const trends = indicatorTrends(rows, { config: DEFAULT_INDICATOR_CONFIG, through: "2026-03" })
const t = (key: string) => key

describe("the trends on the phone (10.10)", () => {
  it("shows every figure of the web's list, each in its section", () => {
    const tree = render(<IndicatorTrendsSection trends={trends} config={DEFAULT_INDICATOR_CONFIG} t={t as never} language="en" />)
    for (const section of ["activity", "safety", "recovery", "practice", "work"]) expect(tree.root.findAll(node => node.props.testID === `trends-${section}`).length).toBeGreaterThan(0)
    for (const figure of TREND_FIGURES) expect(tree.root.findAll(node => node.props.testID === `trend-${figure.id}`).length).toBeGreaterThan(0)
  })

  it("opens a figure larger with its value year by year", () => {
    const tree = render(<IndicatorTrendsSection trends={trends} config={DEFAULT_INDICATOR_CONFIG} t={t as never} language="en" />)
    const duration = tree.root.findAll(node => node.props.testID === "trend-duration" && typeof node.props.onPress === "function")[0]
    act(() => duration.props.onPress())
    const json = JSON.stringify(tree.toJSON())
    expect(json).toContain("indTrend_duration")
    expect(json).toContain("2025")
    expect(json).toContain("60 min (60–60)")
  })

  it("writes a value as the report does, and a withheld one as <5", () => {
    expect(trendText({ kind: "share" }, { value: 12.5, count: 5, of: 40 }, "<5")).toBe("12.5 % (5/40)")
    expect(trendText({ kind: "share" }, { value: null, count: null, of: 3 }, "<5")).toBe("<5")
    expect(trendText({ kind: "share" }, { value: null, count: null, of: 0 }, "<5")).toBe("—")
  })

  it("shows nothing when nothing was recorded", () => {
    const tree = render(<IndicatorTrendsSection trends={{ months: [], years: [] }} config={DEFAULT_INDICATOR_CONFIG} t={t as never} language="en" />)
    expect(tree.toJSON()).toBeNull()
  })
})
