import { mallampatiRequired } from "@lospor/core/clinical-validation"
import { displayPediatricAge, type PediatricAgeUnit } from "@lospor/core/pediatric"
import { premedicationEntries } from "@lospor/core/premedication"
import type { PreopFormData, PreopFormInput, PreopSection } from "@/lib/preop-form-schema"
import type { ClinicalStringKey } from "@/i18n/clinical-strings"
import { formatMessage } from "@/i18n/locale"
import {
  evaluatePreopSectionCompletion,
  type PreopSection as CorePreopSection,
  type PreopVitalsRequirement,
} from "@lospor/core/clinical-validation"

export type PreopSectionLabel = {
  key: PreopSection
  label: string
}

export type PreopSectionOverviewText = {
  patientHint: string
  diagnosisAndProcedure: string
  comorbidities: string
  meds: string
  flags: string
  vitalsRequired: string
  vitalsOptional: string
  mallampatiRequired: string
  labsHint: string
  asaRequired: string
  /** The summaries' own words, in the reader's language (they were English, 2026-10-18). */
  age: string
  /** The language a child's age is said in: "5 months", not "0 y" (10.21.1). */
  language?: "bg" | "en"
  sexMale: string
  sexFemale: string
  comorbidityCount: string
  medicationCount: string
  resultCount: string
  allergy: string
  smoker: string
  familyHistory: string
  bp: string
  hr: string
  wardOrdersHint: string
  medInstructionsHint: string
  orderCount: string
  premedicationHint: string
  plannedHint: string
  fastingHint: string
  /** AI assistance (10.4.1): the consent, asked or given. */
  aiHint: string
  aiAllowed: string
}

/** The overview's text from the clinical strings. */
export function preopOverviewText(tc: (key: ClinicalStringKey) => string, language: string): PreopSectionOverviewText {
  return {
    language: language === "bg" ? "bg" : "en",
    patientHint: tc("overviewPatientHint"), diagnosisAndProcedure: tc("diagnosisAndProcedure"),
    comorbidities: tc("overviewComorbidities"), meds: tc("overviewMeds"), flags: tc("overviewFlags"),
    vitalsRequired: tc("overviewVitalsReq"), vitalsOptional: tc("overviewVitalsOptional"), mallampatiRequired: tc("overviewMallampatiReq"),
    labsHint: tc("overviewLabsHint"), asaRequired: tc("overviewASAReq"),
    age: tc("overviewAge"), sexMale: tc("sexMaleShort"), sexFemale: tc("sexFemaleShort"),
    comorbidityCount: tc("overviewComorbidityCount"), medicationCount: tc("overviewMedicationCount"),
    resultCount: tc("overviewResultCount"), allergy: tc("overviewAllergy"), smoker: tc("overviewSmoker"),
    familyHistory: tc("overviewFamilyHistory"),
    bp: tc("vitalBpShort"), hr: tc("vitalHrShort"),
    wardOrdersHint: tc("overviewWardOrdersHint"), medInstructionsHint: tc("overviewMedInstructionsHint"),
    orderCount: tc("overviewOrderCount"), premedicationHint: tc("overviewPremedicationHint"),
    plannedHint: tc("overviewPlannedHint"), fastingHint: tc("overviewFastingHint"),
    aiHint: tc("aiEnableLabel"), aiAllowed: tc("overviewAiAllowed"),
  }
}

export type PreopSectionOverviewItem = PreopSectionLabel & {
  done: boolean
  required: boolean
  summary: string
}

type PreopSectionValues = Partial<PreopFormInput & PreopFormData>

function ageText(values: PreopSectionValues, text: PreopSectionOverviewText): string {
  const { ageValue, ageUnit, ageYears } = values as { ageValue?: number | null; ageUnit?: PediatricAgeUnit | null; ageYears?: number | null }
  return ageValue != null && (ageUnit === "DAYS" || ageUnit === "MONTHS")
    ? displayPediatricAge({ value: ageValue, unit: ageUnit }, text.language)
    : formatMessage(text.age, { age: ageYears ?? "" })
}

export function buildPreopSectionItems(
  values: PreopSectionValues,
  labels: PreopSectionLabel[],
  text: PreopSectionOverviewText,
  /** The hospital's preop vitals rule (10.6.0); absent, all three are required. */
  vitals?: PreopVitalsRequirement,
): PreopSectionOverviewItem[] {
  const completion = evaluatePreopSectionCompletion(values as Record<string, unknown>, vitals)
  // The order sections are optional and Core's completion does not know them.
  const coreSection: Partial<Record<PreopSection, CorePreopSection>> = {
    patient: "demographics",
    case: "case_details",
    history: "medical_history",
    meds: "current_medications",
    anamnesis: "anamnesis",
    exam: "physical_exam",
    airway: "airway",
    labs: "labs",
    risk: "risk_scores",
  }
  // The examination is required only while the hospital requires a reading of it.
  const examRequired = !vitals || vitals.bloodPressure || vitals.heartRate || vitals.respiratoryRate
  const requiredSections = new Set<PreopSection>([
    "patient", "case", "risk",
    // A small child does not open the mouth on request: no Mallampati is asked for.
    ...(mallampatiRequired(values as Record<string, unknown>) ? ["airway" as const] : []),
    ...(examRequired ? ["exam" as const] : []),
  ])
  const hasBP = values.bpSystolic != null || !!values.bpUnobtainable
  const hasHR = values.heartRate != null || !!values.heartRateUnobtainable
  const hasSpO2 = values.spO2 != null || !!values.spO2Unobtainable

  return labels.map(({ key, label }) => {
    let done = false
    let required = false
    let summary = ""

    switch (key) {
      case "patient":
        required = true
        done = values.ageYears != null
        summary = values.ageYears != null
          ? `${ageText(values, text)} \u00b7 ${values.sex === "MALE" ? text.sexMale : values.sex === "FEMALE" ? text.sexFemale : "-"} \u00b7 ${values.weightKg ?? "-"} kg`
          : text.patientHint
        break
      case "case":
        done = (values.diagnoses?.length ?? 0) > 0 || (values.procedures?.length ?? 0) > 0
        summary = values.procedures?.[0]?.label ?? values.diagnoses?.[0]?.label ?? text.diagnosisAndProcedure
        break
      case "history":
        done = (values.comorbidities?.length ?? 0) > 0
        summary = done ? formatMessage(text.comorbidityCount, { count: values.comorbidities?.length ?? 0 }) : text.comorbidities
        break
      case "meds":
        done = (values.currentMedications?.length ?? 0) > 0
        summary = done ? formatMessage(text.medicationCount, { count: values.currentMedications?.length ?? 0 }) : text.meds
        break
      case "anamnesis":
        done = !!(values.allergies || values.familyAnesthesiaProblems || values.unexplainedAnaesthesiaComplications || values.malignantHyperthermiaHistory || values.smoking || values.substanceAbuse || values.dentalProsthetics || values.looseTeeth)
        summary = [
          values.allergies && text.allergy,
          values.smoking && text.smoker,
          values.familyAnesthesiaProblems && text.familyHistory,
        ].filter(Boolean).join(" \u00b7 ") || text.flags
        break
      case "exam":
        required = true
        done = hasBP && hasHR && hasSpO2
        summary = values.bpSystolic != null
          ? `${text.bp} ${values.bpSystolic}/${values.bpDiastolic ?? "?"} \u00b7 ${text.hr} ${values.heartRate ?? "-"}`
          : examRequired ? text.vitalsRequired : text.vitalsOptional
        break
      case "airway":
        required = mallampatiRequired(values as Record<string, unknown>)
        done = values.mallampati != null || !!values.airwayUnobtainable
        summary = values.mallampati != null ? `Mallampati ${values.mallampati}` : required ? text.mallampatiRequired : ""
        break
      case "labs":
        done = (values.labResults?.length ?? 0) > 0
        summary = done ? formatMessage(text.resultCount, { count: values.labResults?.length ?? 0 }) : text.labsHint
        break
      case "wardOrders":
        done = (values.preopWardOrders?.length ?? 0) > 0
        summary = done ? formatMessage(text.orderCount, { count: values.preopWardOrders?.length ?? 0 }) : text.wardOrdersHint
        break
      case "medInstructions":
        done = (values.preopMedicationInstructions?.length ?? 0) > 0
        summary = done ? formatMessage(text.orderCount, { count: values.preopMedicationInstructions?.length ?? 0 }) : text.medInstructionsHint
        break
      case "premedication": {
        const count = premedicationEntries(values.preopPremedicationOrders?.DAY_BEFORE).length + premedicationEntries(values.preopPremedicationOrders?.MORNING).length
        done = count > 0
        summary = done ? formatMessage(text.orderCount, { count }) : text.premedicationHint
        break
      }
      case "planned": {
        const techniques = (values.plannedAnaesthesia as { techniques?: unknown[] } | null | undefined)?.techniques ?? []
        done = techniques.length > 0
        summary = done ? formatMessage(text.orderCount, { count: techniques.length }) : text.plannedHint
        break
      }
      case "fasting": {
        // A child's or an adult's order, or an emergency's record of the last intake (10.14.0).
        const count = (values.pediatricFasting?.length ?? 0) + (values.adultFasting?.length ?? 0) + (values.fastingIntake?.length ?? 0)
        done = count > 0 || values.fastingIntakeUnknown === true
        summary = done ? formatMessage(text.orderCount, { count: Math.max(count, 1) }) : text.fastingHint
        break
      }
      case "ai":
        done = !!values.aiOptIn
        summary = done ? text.aiAllowed : text.aiHint
        break
      case "risk":
        required = true
        done = values.asaScore != null
        summary = values.asaScore != null
          ? `ASA ${values.asaScore}${values.emergencySurgery ? "E" : ""}`
          : text.asaRequired
        break
    }

    const core = coreSection[key]
    if (core) done = completion[core] === "complete"
    required = requiredSections.has(key)
    return { key, label, done, required, summary }
  })
}
