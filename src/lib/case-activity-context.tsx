import React, { createContext, useContext, type ReactNode } from "react"
import type { CaseActivityPart } from "@lospor/core/case-activity"

/**
 * The case and part (preop, intraop, postop) a screen is showing, for the section cards, tabs and lanes
 * that draw editing cues (10.15.0) without each being handed the case id.
 */
const CaseActivityHere = createContext<{ caseId: string | null; part: CaseActivityPart | null }>({ caseId: null, part: null })

export function CaseActivityScope({ caseId, part, children }: { caseId: string | null | undefined; part: CaseActivityPart; children: ReactNode }) {
  return <CaseActivityHere.Provider value={{ caseId: caseId ?? null, part }}>{children}</CaseActivityHere.Provider>
}

export function useCaseActivityHere() {
  return useContext(CaseActivityHere)
}

/** An intraoperative entry another person changed a moment ago: their colour and initials (10.15.0). */
export type ChartGlowMark = { colour: string; initials: string; name: string }

const NO_GLOW: Readonly<Record<string, ChartGlowMark>> = Object.freeze({})

/**
 * The entries glowing now, by event id, for the chart rows. Like the chart's save state it reaches the rows
 * through context; it changes only when something starts or stops glowing, so rows are otherwise left alone.
 */
export const ChartGlowContext = createContext<Readonly<Record<string, ChartGlowMark>>>(NO_GLOW)

export function useChartGlow(): Readonly<Record<string, ChartGlowMark>> {
  return useContext(ChartGlowContext)
}

export const EMPTY_CHART_GLOW = NO_GLOW

/** The first glowing entry among a row's event ids, or null. */
export function rowGlowOf(ids: readonly string[], glow: Readonly<Record<string, ChartGlowMark>>): ChartGlowMark | null {
  if (glow === NO_GLOW) return null
  for (const id of ids) {
    const mark = glow[id]
    if (mark) return mark
  }
  return null
}
