import React, { useEffect, useMemo, type ReactNode, type RefObject } from "react"
import { caseActivityEntryLine, caseActivityInitials, caseActivitySection, type IntraopActivityLane } from "@lospor/core/case-activity"
import { CaseActivityScope, ChartGlowContext, EMPTY_CHART_GLOW, type ChartGlowMark } from "@/lib/case-activity-context"
import { useReportCaseSection } from "@/lib/case-activity-store"
import { useCaseActivity } from "@/lib/use-case-activity"
import { setEntryChanger } from "@/lib/edit-conflict-ask"
import { entryBaseline } from "@/lib/entry-baseline"
import type { LogEvent } from "@/lib/intraop-log-event"

/** Which entry sheet is open on the intraop screen, for the lane the others see this screen entering into. */
export type IntraopOpenSheets = {
  vitals: boolean; drug: boolean; infusion: boolean; fluid: boolean; agent: boolean; event: boolean
}

export function intraopActivityLane(open: IntraopOpenSheets): IntraopActivityLane | null {
  return open.vitals ? "vitals" : open.drug ? "drugs" : open.infusion ? "infusions" : open.fluid ? "fluids" : open.agent ? "agents" : open.event ? "events" : null
}

/**
 * Editing cues on the intraop screen (10.15.0): the others see which lane this screen is entering into, each
 * entry's menu says who entered and changed it, and another person's fresh entries glow with their initials.
 */
export function useIntraopActivityCues(caseId: string, open: IntraopOpenSheets, language: string, timeZone: string | null | undefined, logRef: RefObject<LogEvent[]>) {
  const activity = useCaseActivity(caseId)
  const lane = intraopActivityLane(open)
  useReportCaseSection(caseId, caseActivitySection("intraop", lane))
  // Two people on one entry: what the open sheet was opened on, and who changed an entry since.
  useEffect(() => { entryBaseline.log = lane ? logRef.current : null }, [lane, logRef])
  useEffect(() => () => { entryBaseline.log = null }, [])
  useEffect(() => {
    setEntryChanger(eventId => {
      const author = activity.entry(eventId)
      const userId = author?.changedBy ?? author?.addedBy
      return userId && !activity.isYou(userId) ? activity.nameOf(userId) : null
    })
    return () => setEntryChanger(null)
  })
  const describeEntry = (event: LogEvent) => activity.enabled
    ? caseActivityEntryLine(activity.entry(event.id), activity.nameOf, activity.you, language === "bg" ? "bg" : "en", timeZone ?? undefined)
    : ""
  const { enabled, glowEntries, colourOf, nameOf } = activity
  const chartGlow = useMemo(() => {
    const ids = Object.keys(glowEntries)
    if (!enabled || ids.length === 0) return EMPTY_CHART_GLOW
    const marks: Record<string, ChartGlowMark> = {}
    for (const eventId of ids) {
      const name = nameOf(glowEntries[eventId])
      marks[eventId] = { colour: colourOf(glowEntries[eventId]), initials: caseActivityInitials(name), name }
    }
    return marks
  }, [enabled, glowEntries, colourOf, nameOf])
  return { describeEntry, chartGlow }
}

/** The intraop screen inside its editing-cue scope, with the glow its rows read. */
export function IntraopActivityFrame({ caseId, glow, children }: { caseId: string; glow: Readonly<Record<string, ChartGlowMark>>; children: ReactNode }) {
  return (
    <CaseActivityScope caseId={caseId} part="intraop">
      <ChartGlowContext.Provider value={glow}>{children}</ChartGlowContext.Provider>
    </CaseActivityScope>
  )
}
