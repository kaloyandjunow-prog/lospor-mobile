import type { ReactNode } from "react"
import { Text, View } from "react-native"
import { displayResearchScore } from "@lospor/core/research-scores"
import {
  groupPreopQuestionnaire,
  PREOP_QUESTIONNAIRE_SECTION_LABELS,
  preopQuestionnaireAnswerText,
  type PreopQuestionnaireItem,
  allergyLine,
  titledName,
} from "@lospor/core/preop-documents"
import { plannedAnaesthesiaText } from "@lospor/core/preop-plan"
import { displayClinicalCode, displayOptionEntry } from "@/lib/clinical-display"
import { PEDIATRIC_PREOP_LABELS } from "@/components/preop/pediatric-preop-labels"
import { preopFastingSummary } from "@/lib/preop-fasting-summary"
import { pregnancyOnRecord } from "@lospor/core/fasting"
import { medicationInstructionText, wardOrderText, type PreopMedicationInstruction, type PreopWardOrder } from "@lospor/core/preop-orders"
import { premedicationEntries } from "@lospor/core/premedication"
import { recordAge, recordDiagnoses, recordProcedures, recordRiskScores, recordRiskText } from "@lospor/core/record-facts"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { colors, useThemeRefresh } from "@/theme/colors"

type Tag = { label?: string; code?: string }
type Person = { name: string; title?: string | null } | null | undefined

/** The print data the summary reads, as GET /cases/:id/print-data returns it. */
export type PreopSummaryCase = {
  caseCode?: string | null
  preop: Record<string, unknown> | null
  createdBy?: Person
  user?: Person
  preopQuestionnaire?: PreopQuestionnaireItem[] | null
  // From the print data (10.14.0): the case type, its time zone and the hospital's own fasting minimums.
  clinicalMode?: string | null
  intraop?: { timezone?: string | null } | null
  fastingMinimumHours?: Partial<Record<string, number>> | null
}

function tags(raw: unknown): Tag[] {
  if (Array.isArray(raw)) return raw.filter((item): item is Tag => !!item && typeof item === "object" && typeof (item as Tag).label === "string")
  if (typeof raw !== "string" || !raw.trim()) return []
  const trimmed = raw.trim()
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) return parsed.map(item => {
        const value = item as { label?: unknown; inn?: unknown; name?: unknown }
        const label = value.label ?? value.inn ?? value.name
        return { label: typeof label === "string" ? label : undefined }
      }).filter(tag => !!tag.label)
    } catch {}
  }
  return [{ label: trimmed }]
}

const num = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null
const str = (value: unknown) => typeof value === "string" && value ? value : null
const person = (value: Person) => titledName(value)

function Block({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 4 }}>
      <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 }}>{title}</Text>
      {children}
    </View>
  )
}

function Row({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={{ color: muted ? colors.textSecondary : colors.textPrimary, fontSize: 14, fontWeight: muted ? "500" : "600", lineHeight: 20 }}>{children}</Text>
}

/** The whole questionnaire, every answer shown: "no" too, and a dash for none. */
function QuestionnaireBlock({ items, language, tc }: { items: readonly PreopQuestionnaireItem[]; language: "en" | "bg"; tc: (key: ClinicalStringKey) => string }) {
  const groups = groupPreopQuestionnaire(items)
  if (groups.length === 0) return null
  return (
    <Block title={tc("preopSummaryQuestionnaire")} testID="preop-summary-questionnaire">
      <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 4 }}>{tc("preopSummaryQuestionnaireHint")}</Text>
      {groups.map(group => (
        <View key={group.section} style={{ gap: 2, marginBottom: 6 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>{PREOP_QUESTIONNAIRE_SECTION_LABELS[language][group.section]}</Text>
          {group.rows.map(({ item, depth }) => (
            <View key={item.stableKey} testID={`preop-summary-answer-${item.stableKey}`} style={{ flexDirection: "row", gap: 10, paddingLeft: depth ? 14 : 0 }}>
              <Text style={{ flex: 1, color: depth ? colors.textSecondary : colors.textPrimary, fontSize: 14, lineHeight: 20 }}>{depth ? "– " : ""}{item.label[language]}</Text>
              <Text style={{ color: item.answer === "YES" ? colors.textPrimary : colors.textSecondary, fontSize: 14, fontWeight: item.answer === "YES" ? "800" : "500" }}>{preopQuestionnaireAnswerText(item, language)}</Text>
            </View>
          ))}
        </View>
      ))}
    </Block>
  )
}

/** The preop summary on the phone: the same content as web's sheet, as cards. */
export function PreopSummaryCard({ data, language, tc }: {
  data: PreopSummaryCase
  language: "en" | "bg"
  tc: (key: ClinicalStringKey) => string
}) {
  useThemeRefresh()
  const p = data.preop ?? {}
  const fastingLabels = PEDIATRIC_PREOP_LABELS[language]
  const comorbidities = tags(p.comorbidities)
  const meds = tags(p.currentMedications)
  const labs = Array.isArray(p.labResults) ? (p.labResults as { test?: string; value?: string; unit?: string }[]).filter(lab => lab?.value) : []
  // The aspiration-risk factors are read from the diagnoses, comorbidities, home medications and the questionnaire (10.14.0).
  const fasting = preopFastingSummary({ ...p, diagnoses: tags(p.diagnosesJson), comorbidities, currentMedications: meds }, {
    pregnant: pregnancyOnRecord(data.preopQuestionnaire), language, clinicalMode: data.clinicalMode, timeZone: data.intraop?.timezone ?? null, hospitalHours: data.fastingMinimumHours })

  const scores = [
    str(p.asaScore) ? `ASA ${p.asaScore}${p.emergencySurgery === true ? "E" : ""}` : null,
    // With how many questions were answered: 0 of 6 from no answers is not a low risk.
    ...recordRiskScores(p, language).map(item => `${item.name} ${recordRiskText(item, language)}`),
    num(p.povocScore) != null ? `POVOC ${displayResearchScore("povoc", num(p.povocScore)!, language)}` : null,
    num(p.coldsScore) != null ? `COLDS ${displayResearchScore("colds", num(p.coldsScore)!, language)}` : null,
  ].filter((line): line is string => !!line)

  const vitals = [
    num(p.bpSystolic) && num(p.bpDiastolic) ? `${tc("preopSummaryBp")} ${p.bpSystolic}/${p.bpDiastolic}` : null,
    num(p.heartRate) ? `${tc("preopSummaryHr")} ${p.heartRate}` : null,
    num(p.spO2) ? `SpO₂ ${p.spO2} %` : null,
    num(p.temperature) ? `T ${p.temperature} °C` : null,
  ].filter(Boolean).join(" · ")

  const airway = [
    str(p.mallampati) ? `Mallampati ${displayClinicalCode("option:MALLAMPATI", String(p.mallampati), language)}` : null,
    num(p.mouthOpeningCm) ? `${tc("preopSummaryMouthOpening")} ${p.mouthOpeningCm} cm` : null,
    str(p.neckMobility) ? displayClinicalCode("option:NECK_MOBILITY", String(p.neckMobility), language) : null,
  ].filter((line): line is string => !!line)

  // The ward's instructions (10.14.0), nil by mouth first, as on the printout.
  const wardOrders = Array.isArray(p.preopWardOrders) ? (p.preopWardOrders as PreopWardOrder[]).map(order => wardOrderText(order, language)).filter(Boolean) : []
  const instructions = Array.isArray(p.preopMedicationInstructions) ? (p.preopMedicationInstructions as PreopMedicationInstruction[]).map(row => medicationInstructionText(row, language)).filter(Boolean) : []
  const premedOrders = (p.preopPremedicationOrders ?? {}) as Record<string, string | null | undefined>
  const premedication = ([["DAY_BEFORE", "summaryPremedEve"], ["MORNING", "summaryPremedAM"]] as const).flatMap(([phase, title]) => {
    const entries = premedicationEntries(premedOrders[phase]).map(entry => displayOptionEntry("PREMED_DRUG", entry, language))
    return entries.length > 0 ? [`${tc(title)}: ${entries.join("; ")}`] : []
  })
  // Whose sheet it is and for what, first, as on the printout.
  const identity = [
    data.caseCode,
    recordAge(p, language),
    num(p.weightKg) != null ? `${p.weightKg} kg` : null,
    num(p.heightCm) != null ? `${p.heightCm} cm` : null,
  ].filter(Boolean).join(" · ")
  const diagnoses = recordDiagnoses(p)
  const procedures = recordProcedures(p, language)
  const urgency = p.emergencySurgery === true ? tc("emergencySurgery") : p.elective === true ? tc("electiveSurgery") : null
  const consultant = person(data.createdBy)
  const holder = person(data.user)

  return (
    <View style={{ gap: 12 }} testID="preop-summary-card">
      {identity || diagnoses || procedures ? (
        <Block title={tc("sectionPatient")} testID="preop-summary-patient">
          {identity ? <Row>{identity}</Row> : null}
          {diagnoses ? <Row>{tc("summaryDiagnosis")}: {diagnoses}</Row> : null}
          {procedures ? <Row>{tc("summaryProcedure")}: {procedures}</Row> : null}
          {urgency ? <Row muted>{urgency}</Row> : null}
        </Block>
      ) : null}
      {p.allergies === true || p.latexAllergy === true ? (
        <View testID="preop-summary-allergy" style={{ borderWidth: 2, borderColor: colors.danger, borderRadius: 14, padding: 12 }}>
          <Text style={{ color: colors.danger, fontSize: 15, fontWeight: "900" }}>
            {tc("preopSummaryAllergy")}: {allergyLine(tags(p.allergyDetails).map(tag => tag.label), p.latexAllergy === true, tc("preopSummaryLatex"))}
          </Text>
        </View>
      ) : p.allergies === false ? <Text style={{ color: colors.textMuted, fontSize: 13 }}>{tc("preopSummaryNkda")}</Text> : null}

      {plannedAnaesthesiaText(p.plannedAnaesthesia, language === "bg" ? "bg" : "en") ? (
        <Block title={tc("plannedAnaesthesia")} testID="preop-summary-planned-anaesthesia">
          <Row>{plannedAnaesthesiaText(p.plannedAnaesthesia, language === "bg" ? "bg" : "en")}</Row>
        </Block>
      ) : null}
      <QuestionnaireBlock items={data.preopQuestionnaire ?? []} language={language} tc={tc} />
      {comorbidities.length > 0 ? (
        <Block title={tc("preopSummaryConditions")} testID="preop-summary-conditions">
          {comorbidities.map((tag, index) => <Row key={`c-${index}`}>{tag.label}</Row>)}
        </Block>
      ) : null}

      {meds.length > 0 ? <Block title={tc("preopSummaryMeds")}>{meds.map((tag, index) => <Row key={index}>{tag.label}</Row>)}</Block> : null}
      {vitals ? <Block title={tc("preopSummaryExam")}><Row>{vitals}</Row></Block> : null}
      {airway.length > 0 || p.difficultAirwayHistory === true || p.anticipatedDifficultAirway === true ? (
        <Block title={tc("preopSummaryAirway")}>
          {airway.map(line => <Row key={line}>{line}</Row>)}
          {p.difficultAirwayHistory === true ? <Text style={{ color: colors.danger, fontSize: 14, fontWeight: "800" }}>{tc("difficultAirwayHx")}</Text> : null}
          {p.anticipatedDifficultAirway === true ? <Text style={{ color: colors.danger, fontSize: 14, fontWeight: "800" }}>{tc("anticipatedDifficultAirway")}</Text> : null}
        </Block>
      ) : null}
      {scores.length > 0 ? <Block title={tc("preopSummaryScores")} testID="preop-summary-scores">{scores.map(line => <Row key={line}>{line}</Row>)}</Block> : null}
      {labs.length > 0 ? <Block title={tc("preopSummaryLabs")}>{labs.slice(0, 16).map((lab, index) => <Row key={index}>{lab.test} {lab.value}{lab.unit ? ` ${lab.unit}` : ""}</Row>)}</Block> : null}
      {fasting.order.length + fasting.fastedFrom.length + fasting.fullStomach.length > 0 || fasting.intakeUnknown ? (
        <Block title={tc("preopSummaryNpo")} testID="preop-summary-npo">
          {fasting.fullStomach.length > 0 ? (
            <View testID="preop-summary-full-stomach" style={{ borderWidth: 2, borderColor: colors.danger, borderRadius: 10, padding: 8, marginBottom: 4 }}>
              <Text style={{ color: colors.danger, fontSize: 15, fontWeight: "900" }}>{fastingLabels.fullStomach}</Text>
              <Text style={{ color: colors.danger, fontSize: 12 }}>{fasting.fullStomach.join(", ")}</Text>
            </View>
          ) : null}
          {fasting.intakeUnknown ? <Row>{fastingLabels.intakeUnknown}: {fastingLabels.intakeUnknownHint}</Row> : null}
          {fasting.fastedFrom.map(row => <Row key={row.category}>{fastingLabels.fastedFrom.replace("{category}", row.label).replace("{last}", row.lastClock).replace("{fasted}", row.fastedClock)}{row.nextDay ? ` (${fastingLabels.nextDay})` : ""}</Row>)}
          {fasting.order.map(row => <Row key={row.category}>{row.label}: {tc("preopSummaryNpoHours").replace("{hours}", String(row.hoursBefore))}</Row>)}
        </Block>
      ) : null}

      {fasting.orderText || wardOrders.length > 0 ? (
        <Block title={tc("preopSummaryWardOrders")} testID="preop-summary-ward-orders">
          {fasting.orderText ? <Row><Text testID="preop-summary-fasting-order" style={{ fontWeight: "900" }}>{tc("preopSummaryNpo")}: {fasting.orderText}</Text></Row> : null}
          {wardOrders.map((line, index) => <Row key={index}>{line}</Row>)}
        </Block>
      ) : null}

      {instructions.length > 0 ? (
        <Block title={tc("sectionMedInstructions")} testID="preop-summary-medication-instructions">
          {instructions.map((line, index) => <Row key={index}>{line}</Row>)}
        </Block>
      ) : null}
      {premedication.length > 0 ? (
        <Block title={tc("tabPremedication")} testID="preop-summary-premedication">
          {premedication.map(line => <Row key={line}>{line}</Row>)}
        </Block>
      ) : null}

      {consultant ? <Text style={{ color: colors.textMuted, fontSize: 12 }}>{tc("preopSummaryConsultedBy")}: {consultant}{holder && holder !== consultant ? ` · ${tc("preopSummaryHandedTo")}: ${holder}` : ""}</Text> : null}
    </View>
  )
}
