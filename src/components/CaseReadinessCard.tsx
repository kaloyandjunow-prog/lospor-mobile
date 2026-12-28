import React from "react"
import { Text, TouchableOpacity, View } from "react-native"
import { useRouter } from "expo-router"
import { caseReadiness, type CaseReadiness, type ReadinessItem } from "@lospor/core/case-readiness"
import { READINESS_COPY } from "@/lib/readiness-copy"
import { usePreferences } from "@/lib/preferences-context"
import { usePreopProfiles } from "@/lib/use-preop-profile"
import { preopSectionConfigFor, preopVitalsRequirementFor } from "@lospor/core/preop-orders"
import type { PreopAssessmentProfile } from "@lospor/core/preop-assessment"
import { colors, withAlpha } from "@/theme/colors"

type CaseLike = {
  clinicalMode?: string | null
  preop?: unknown
  intraop?: unknown
  postop?: unknown
}

const TEXT = {
  en: { title: "Before this case can be finalised", warnings: "Worth a look (does not block)", goTo: "Go to", stage: { preop: "Preop", intraop: "Intraop", postop: "Postop" } },
  bg: { title: "Преди случаят да бъде приключен", warnings: "Заслужава поглед (не блокира)", goTo: "Към", stage: { preop: "Предоп.", intraop: "Интраоп.", postop: "Следоп." } },
} as const

export function readinessOf(caseData: CaseLike, profiles?: PreopAssessmentProfile | null): CaseReadiness {
  const mode = caseData.clinicalMode === "PEDIATRIC" ? "PEDIATRIC" : "ADULT"
  return caseReadiness({
    clinicalMode: mode,
    // The hospital's preop vitals rule (10.6.0), the one the server finalizes by.
    preopVitals: preopVitalsRequirementFor(preopSectionConfigFor(profiles?.sectionConfigs, mode)),
    preop: (caseData.preop ?? null) as Record<string, unknown> | null,
    intraop: (caseData.intraop ?? null) as Record<string, unknown> | null,
    postop: (caseData.postop ?? null) as Record<string, unknown> | null,
  })
}

/**
 * The list to show: the case as it stands now, which follows every edit made
 * since; the server's refusal only when the case looks complete here and the
 * server still said no. This screen stays mounted while the clinician goes
 * and fixes things, so a remembered refusal alone would go stale.
 */
export function shownReadiness(caseData: CaseLike, refusal: CaseReadiness | null, profiles?: PreopAssessmentProfile | null): CaseReadiness {
  const local = readinessOf(caseData, profiles)
  return local.blockers.length === 0 && refusal ? refusal : local
}

/** "Finalise (3)": the count of what still blocks, beside the button. */
export function finaliseLabel(label: string, caseData: CaseLike, refusal: CaseReadiness | null, profiles?: PreopAssessmentProfile | null): string {
  const count = shownReadiness(caseData, refusal, profiles).blockers.length
  return count > 0 ? `${label} (${count})` : label
}

/** finaliseLabel under the hospital's preop vitals rule (10.6.0), for the Finalise button's text. */
export function FinaliseLabel({ label, caseData, refusal }: { label: string; caseData: CaseLike; refusal: CaseReadiness | null }) {
  const profiles = usePreopProfiles()
  return <>{finaliseLabel(label, caseData, refusal, profiles)}</>
}

/** The screen and part of it a "Go to" opens, as this app routes them. */
export function readinessRoute(caseId: string, item: ReadinessItem): string {
  const target = item.target
  if (target.stage === "preop") {
    return `/(app)/cases/new?continue=${caseId}${target.section ? `&focus=${target.section}` : ""}`
  }
  return `/(app)/cases/${target.stage}/${caseId}?focus=${target.area}`
}

/**
 * Everything that stands between this case and finalising, at once (1.5.0).
 *
 * Blockers first, each with a way to it; warnings after, marked as not
 * blocking.
 */
export function CaseReadinessCard({ caseId, caseData, refusal, canEdit }: {
  caseId: string
  caseData: CaseLike & { status?: string | null }
  refusal: CaseReadiness | null
  canEdit: boolean
}) {
  const router = useRouter()
  const { language } = usePreferences()
  const profiles = usePreopProfiles()
  if (!canEdit || caseData.status === "COMPLETE") return null
  const locale = language === "bg" ? "bg" : "en"
  const copy = READINESS_COPY[locale]
  const text = TEXT[locale]
  const readiness = shownReadiness(caseData, refusal, profiles)
  if (readiness.blockers.length === 0 && readiness.warnings.length === 0) return null

  const row = (item: ReadinessItem, blocker: boolean) => (
    <TouchableOpacity
      key={`${item.kind}-${item.target.stage}`}
      onPress={() => router.push(readinessRoute(caseId, item) as never)}
      accessibilityRole="button"
      style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9 }}
    >
      <Text style={{
        color: blocker ? colors.danger : colors.warning, fontSize: 12, fontWeight: "800",
        textTransform: "uppercase", minWidth: 56,
      }}>
        {text.stage[item.target.stage]}
      </Text>
      <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: "600" }}>{copy[item.kind]}</Text>
      <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "800" }}>{text.goTo} →</Text>
    </TouchableOpacity>
  )

  return (
    <View style={{
      marginBottom: 16, borderRadius: 12, borderWidth: 1, padding: 12,
      borderColor: withAlpha(readiness.blockers.length > 0 ? colors.danger : colors.warning, "55"),
      backgroundColor: colors.surfaceRaised,
    }}>
      {readiness.blockers.length > 0 ? (
        <>
          <Text style={{ color: colors.danger, fontSize: 12, fontWeight: "900" }}>
            {text.title} ({readiness.blockers.length})
          </Text>
          {readiness.blockers.map(item => row(item, true))}
        </>
      ) : null}
      {readiness.warnings.length > 0 ? (
        <>
          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "900", marginTop: readiness.blockers.length > 0 ? 8 : 0 }}>
            {text.warnings}
          </Text>
          {readiness.warnings.map(item => row(item, false))}
        </>
      ) : null}
    </View>
  )
}
