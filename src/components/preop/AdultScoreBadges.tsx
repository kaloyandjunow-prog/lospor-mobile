import { View } from "react-native"
import { riskBandReady } from "@lospor/core/risk"
import { apfelRiskLabel, rcriRiskLabel, stopBangRiskLabel, type RiskLevel } from "@/lib/case-detail-summary"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { ScoreBadge } from "./ScoreBadge"

type Score = "RCRI" | "APFEL" | "STOPBANG"

/** RCRI, Apfel and STOP-BANG side by side on the adult form; a score whose inputs are switched off says so. */
export function AdultScoreBadges({ rcriScore, apfelScore, stopBangScore, answers, available, language, tc }: {
  rcriScore: number
  apfelScore: number
  stopBangScore: number
  /** The answers behind each score: null or undefined is a question not answered yet. */
  answers: Record<Score, readonly (boolean | null | undefined)[]>
  available: (score: Score) => boolean
  language: string
  tc: (key: ClinicalStringKey) => string
}) {
  const unavailable = (score: Score) => available(score) ? undefined : tc("preopScoreUnavailable")
  const incomplete = (score: Score, band: { label: string; level: RiskLevel } | null | undefined) => {
    const answered = answers[score].filter(value => value != null).length
    return !band || riskBandReady({ severity: band.level }, answered, answers[score].length) ? undefined : `${answered}/${answers[score].length} ${tc("riskCriteriaAnswered")}`
  }
  const rcri = rcriRiskLabel(rcriScore, language), apfel = apfelRiskLabel(apfelScore, language), stopBang = stopBangRiskLabel(stopBangScore, language)
  return (
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
      <ScoreBadge label="RCRI" score={rcriScore} max={6} riskLabel={rcri} incomplete={incomplete("RCRI", rcri)} unavailable={unavailable("RCRI")} />
      <ScoreBadge label="Apfel" score={apfelScore} max={4} riskLabel={apfel} incomplete={incomplete("APFEL", apfel)} unavailable={unavailable("APFEL")} />
      <ScoreBadge label="STOP-BANG" score={stopBangScore} max={8} riskLabel={stopBang} incomplete={incomplete("STOPBANG", stopBang)} unavailable={unavailable("STOPBANG")} />
    </View>
  )
}
