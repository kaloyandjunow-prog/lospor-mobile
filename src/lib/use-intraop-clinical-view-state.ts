import { formatHHMM } from "@/lib/intraop-format"
import { activeTechniquesForCase, isGeneralAnesthesiaCase } from "@/lib/intraop-monitoring-defaults"
import { latestVitalSnapshot, previousVitalAfterIndex, vitalFieldVisibility } from "@/lib/intraop-vital-log"
import type { LogEvent } from "@/lib/intraop-log-event"
import { serverNow } from "@/lib/server-clock"

type CaseInfo = {
  techniques?: string[]
} | null

export function useIntraopClinicalViewState(
  log: LogEvent[],
  techniques: string[],
  caseInfo: CaseInfo,
  monitoring: string[],
) {
  const lastVitals = latestVitalSnapshot(log)
  const now = serverNow()
  const timeStr = formatHHMM(now)
  const activeTechniques = activeTechniquesForCase(techniques, caseInfo?.techniques)
  const isGACase = isGeneralAnesthesiaCase(activeTechniques)
  const vitalVisibility = vitalFieldVisibility(isGACase, monitoring)

  function prevVitalFor(idx: number): LogEvent | undefined {
    return previousVitalAfterIndex(log, idx)
  }

  return {
    lastVitals,
    timeStr,
    prevVitalFor,
    activeTechniques,
    isGACase,
    vitalVisibility,
  }
}
