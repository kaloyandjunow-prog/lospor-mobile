import React from "react"
import { recordAge, recordDiagnoses, recordPreopVitals, recordProcedures, recordRiskScores } from "@lospor/core/record-facts"
import { View, Text } from "react-native"
import { colors, withAlpha } from "@/theme/colors"
import { usePreferences, type ClinicalStringKey, type TranslationKey } from "@/lib/preferences-context"
import { SummaryCard, InfoRow, Chip, ChipRow, Divider } from "./CaseDetailPrimitives"
import {
  asaColor,
  calcCaseIBW,
  riskColor,
  type CaseData,
} from "@/lib/case-detail-summary"

export function PreopCard({ preop, clinicalMode, tc, t }: { preop: CaseData["preop"]; clinicalMode?: CaseData["clinicalMode"]; tc: (key: ClinicalStringKey) => string; t: (key: TranslationKey) => string }) {
  const { language } = usePreferences()
  if (!preop) {
    return (
      <SummaryCard title={tc("cardPreop")}>
        <Text style={{ color: colors.textMuted, fontSize: 12 }}>{t("noPreopData")}</Text>
      </SummaryCard>
    )
  }

  const bmi = preop.bmi ?? (
    preop.weightKg != null && preop.heightCm != null
      ? Math.round(preop.weightKg / Math.pow(preop.heightCm / 100, 2) * 10) / 10
      : undefined
  )
  const showIBW = clinicalMode === "PEDIATRIC" || (bmi != null && bmi >= 30)
  const ibw = showIBW ? calcCaseIBW({
    clinicalMode,
    sex: preop.sex,
    heightCm: preop.heightCm,
    ageValue: preop.ageValue,
    ageUnit: preop.ageUnit,
  }) : null

  const bloodType = preop.bloodType && preop.rhFactor
    ? `${preop.bloodType}${preop.rhFactor === "POSITIVE" ? "+" : preop.rhFactor === "NEGATIVE" ? "−" : preop.rhFactor}`
    : undefined

  const sexLabel = preop.sex === "MALE" ? tc("sexMale") : preop.sex === "FEMALE" ? tc("sexFemale") : preop.sex

  const vitals = recordPreopVitals(preop, language)
  // With how much of each score was asked: the calculators count an unasked question as "no".
  const riskItems = recordRiskScores(preop, language)

  return (
    <SummaryCard title={tc("cardPreop")}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {/* Left: demographics */}
        <View style={{ flex: 1 }}>
          <InfoRow label={tc("summaryAge")} value={recordAge(preop, language) || null} />
          <InfoRow label={tc("summarySex")} value={sexLabel ?? null} />
          <InfoRow label={tc("summaryHeight")} value={preop.heightCm != null ? `${preop.heightCm} cm` : null} />
          <InfoRow label={tc("summaryWeight")} value={preop.weightKg != null ? `${preop.weightKg} kg` : null} />
          <InfoRow label={tc("summaryBMI")} value={bmi != null ? `${Math.round(bmi * 10) / 10} kg/m²` : null} />
          {showIBW && ibw != null && (
            <InfoRow label={tc("summaryIBW")} value={`${ibw} kg`} valueColor={colors.warning} />
          )}
          <InfoRow label={tc("summaryBloodType")} value={bloodType ?? null} />
        </View>

        {/* Right: ASA + risk scores */}
        <View style={{ width: 116, alignItems: "center" }}>
          {preop.asaScore ? (
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{
                width: 54, height: 54, borderRadius: 999, alignItems: "center", justifyContent: "center",
                backgroundColor: withAlpha(asaColor(preop.asaScore), "22"),
                borderWidth: 2, borderColor: withAlpha(asaColor(preop.asaScore), "88"),
              }}>
                <Text style={{ color: asaColor(preop.asaScore), fontSize: 18, fontWeight: "900" }}>
                  {preop.asaScore}{preop.emergencySurgery ? "E" : ""}
                </Text>
              </View>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>ASA</Text>
            </View>
          ) : null}

          {riskItems.map(it => {
            // Unanswered questions count as "no": no band and no colour until all are answered, unless it is already high.
            const c = it.risk ? riskColor(it.severity) : colors.textMuted
            return (
              <View key={it.name} style={{ alignItems: "center", marginBottom: 8, width: "100%" }}>
                <View style={{
                  paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
                  backgroundColor: withAlpha(c, "22"), borderWidth: 1, borderColor: withAlpha(c, "55"),
                  width: "100%", alignItems: "center",
                }}>
                  <Text style={{ color: c, fontSize: 13, fontWeight: "800" }}>
                    {it.score}/{it.max}
                  </Text>
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: "center", marginTop: 2 }}>
                  {it.name}
                </Text>
                {it.risk ? <Text style={{ color: c, fontSize: 12, textAlign: "center" }}>
                  {it.risk}
                </Text> : null}
                {it.answered < it.criteria ? (
                  <Text style={{ color: colors.warning, fontSize: 12, textAlign: "center" }}>
                    {`${it.answered}/${it.criteria} ${tc("riskCriteriaAnswered")}`}
                  </Text>
                ) : null}
              </View>
            )
          })}
        </View>
      </View>

      {(preop.emergencySurgery || preop.highRiskSurgery) && (
        <ChipRow>
          {preop.emergencySurgery && <Chip label={t("emergencyChip")} color={colors.danger} />}
          {preop.highRiskSurgery && <Chip label={t("highRiskChip")} color={colors.warning} />}
        </ChipRow>
      )}

      <Divider />

      <InfoRow label={tc("summaryDiagnosis")} value={recordDiagnoses(preop) || null} />
      <InfoRow label={tc("summaryProcedure")} value={recordProcedures(preop, language) || null} />

      {vitals.length > 0 && (
        <View style={{ marginTop: 4 }}>
          <Text style={{
            color: colors.textMuted, fontSize: 12, marginBottom: 4,
            textTransform: "uppercase", letterSpacing: 0.5,
          }}>
            {tc("summaryPreopVitals")}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
            {vitals.join("  ·  ")}
          </Text>
          {preop.heartArrhythmia && (
            <Text style={{ color: colors.warning, fontSize: 12, marginTop: 2 }}>{tc("summaryArrhythmia")}</Text>
          )}
        </View>
      )}

      {preop.teamNotes ? (
        <View style={{ marginTop: 8 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontStyle: "italic" }}>
            {preop.teamNotes}
          </Text>
        </View>
      ) : null}
    </SummaryCard>
  )
}

// ─── Card 2: Medical History ──────────────────────────────────────────────────

