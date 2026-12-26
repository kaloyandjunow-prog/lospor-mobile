import { pregnancyOnRecord } from "@lospor/core/fasting"
import { normalizePlannedAnaesthesia } from "@lospor/core/preop-plan"
import { commaToTags } from "@/lib/preop-server-values"
import type { PremedicationOrders } from "@lospor/core/premedication"
import { tciPatientFrom, type TciPatient } from "@lospor/core/tci"
import type {
  ClinicalMode,
  PediatricAgeInput,
  PediatricAgeUnit,
  PediatricFastingCategory,
} from "@lospor/core/pediatric"

export { useAllergyCheck } from "@/lib/use-allergy-check"

export type IntraopPreopSummary = {
  clinicalMode: ClinicalMode
  age?: number
  ageValue?: number
  ageUnit?: PediatricAgeUnit
  ageApproxDays?: number
  weight?: number
  height?: number
  sex?: string
  mallampati?: string
  neckMobility?: string
  mouthOpeningCm?: number
  cormackLehane?: string
  /** Technique codes planned at the preop visit (Core preop-plan). */
  plannedTechniques?: string[]
  comorbidities?: { label: string; code?: string }[]
  currentMedications?: { label: string; atcCode?: string }[]
  allergies?: boolean | null
  allergyDetails?: unknown
  /** The child's nil-by-mouth assignment, read as clock times once surgery starts. */
  pediatricFasting?: { category: PediatricFastingCategory; hoursBefore: number }[]
  /** Nil by mouth for adults and emergencies (10.14.0), read by Core's fastingOverview. */
  adultFasting?: unknown
  fastingIntake?: unknown
  fastingIntakeUnknown?: boolean | null
  /** Read for the aspiration-risk factors (10.14.0). */
  diagnoses?: { label: string; code?: string }[]
  pregnant?: boolean
  emergencySurgery?: boolean | null
  /** The premedication ordered at the preop visit; the record's premedication starts from it. */
  premedicationOrders?: PremedicationOrders
  // What SPS reads (10.2.0): P1 MH, P4 latex, P3 ПОГП.
  malignantHyperthermiaHistory?: boolean | null
  familyAnesthesiaProblems?: boolean | null
  latexAllergy?: boolean | null
  /** The preop BP: the hypertension baseline when it was entered. */
  bpSystolic?: number | null
  bpDiastolic?: number | null
  asaScore?: string | null
  apfelScore?: number | null
  apfelPONVHistory?: boolean | null
}

function numberOrUndefined(value: unknown): number | undefined {
  return value != null ? Number(value) : undefined
}

function premedicationOrdersOf(value: unknown): PremedicationOrders | undefined {
  if (!value || typeof value !== "object") return undefined
  const orders = value as Record<string, unknown>
  const text = (phase: string) => typeof orders[phase] === "string" ? orders[phase] as string : ""
  return { DAY_BEFORE: text("DAY_BEFORE"), MORNING: text("MORNING") }
}

export function buildIntraopPreopSummary(
  preop: Record<string, unknown> | null | undefined,
  clinicalMode: ClinicalMode = "ADULT",
): IntraopPreopSummary {
  const pd = preop ?? {}
  return {
    clinicalMode,
    age: numberOrUndefined(pd.ageYears) ?? numberOrUndefined(pd.age),
    ageValue: numberOrUndefined(pd.ageValue),
    ageUnit: pd.ageUnit === "DAYS" || pd.ageUnit === "MONTHS" || pd.ageUnit === "YEARS"
      ? pd.ageUnit
      : undefined,
    ageApproxDays: numberOrUndefined(pd.ageApproxDays),
    weight: numberOrUndefined(pd.weightKg) ?? numberOrUndefined(pd.weight),
    height: numberOrUndefined(pd.heightCm) ?? numberOrUndefined(pd.height),
    sex: typeof pd.sex === "string" ? pd.sex : undefined,
    mallampati: typeof pd.mallampati === "string" ? pd.mallampati : undefined,
    neckMobility: typeof pd.neckMobility === "string" ? pd.neckMobility : undefined,
    mouthOpeningCm: numberOrUndefined(pd.mouthOpeningCm),
    cormackLehane: typeof pd.cormackLehane === "string" ? pd.cormackLehane : undefined,
    plannedTechniques: normalizePlannedAnaesthesia(pd.plannedAnaesthesia).techniques,
    comorbidities: Array.isArray(pd.comorbidities) ? pd.comorbidities as IntraopPreopSummary["comorbidities"] : [],
    // The server sends them as text holding the list. The warnings before a spinal, and others, read them here.
    currentMedications: commaToTags(pd.currentMedications),
    // For the allergy check when a drug is given (1.5.0).
    allergies: typeof pd.allergies === "boolean" ? pd.allergies : null,
    allergyDetails: pd.allergyDetails,
    pediatricFasting: Array.isArray(pd.pediatricFasting)
      ? (pd.pediatricFasting as { category?: unknown; hoursBefore?: unknown }[])
        .filter((row): row is { category: PediatricFastingCategory; hoursBefore: number } =>
          typeof row?.category === "string" && typeof row.hoursBefore === "number")
      : undefined,
    premedicationOrders: premedicationOrdersOf(pd.preopPremedicationOrders),
    adultFasting: pd.adultFasting,
    fastingIntake: pd.fastingIntake,
    fastingIntakeUnknown: typeof pd.fastingIntakeUnknown === "boolean" ? pd.fastingIntakeUnknown : null,
    diagnoses: Array.isArray(pd.diagnosesJson) ? pd.diagnosesJson as IntraopPreopSummary["diagnoses"] : [],
    pregnant: pregnancyOnRecord(pd.assessmentAnswers),
    emergencySurgery: typeof pd.emergencySurgery === "boolean" ? pd.emergencySurgery : null,
    malignantHyperthermiaHistory: typeof pd.malignantHyperthermiaHistory === "boolean" ? pd.malignantHyperthermiaHistory : null,
    familyAnesthesiaProblems: typeof pd.familyAnesthesiaProblems === "boolean" ? pd.familyAnesthesiaProblems : null,
    latexAllergy: typeof pd.latexAllergy === "boolean" ? pd.latexAllergy : null,
    bpSystolic: typeof pd.bpSystolic === "number" ? pd.bpSystolic : null,
    bpDiastolic: typeof pd.bpDiastolic === "number" ? pd.bpDiastolic : null,
    asaScore: typeof pd.asaScore === "string" ? pd.asaScore : null,
    apfelScore: numberOrUndefined(pd.apfelScore) ?? null,
    apfelPONVHistory: typeof pd.apfelPONVHistory === "boolean" ? pd.apfelPONVHistory : null,
  }
}
export function pediatricAgeFromPreop(
  preop: IntraopPreopSummary | null | undefined,
): PediatricAgeInput | null {
  if (preop?.clinicalMode !== "PEDIATRIC") return null
  if (
    preop.ageValue != null
    && Number.isFinite(preop.ageValue)
    && preop.ageUnit
  ) {
    return { value: preop.ageValue, unit: preop.ageUnit }
  }
  if (preop.ageApproxDays != null && Number.isFinite(preop.ageApproxDays)) {
    return { value: preop.ageApproxDays, unit: "DAYS" }
  }
  if (preop.age != null && Number.isFinite(preop.age)) {
    return { value: preop.age, unit: "YEARS" }
  }
  return null
}
/** The patient a TCI model is worked out for; null when age, weight, height or sex is missing (2026-10-18). */
export function tciPatientFromPreop(preop: IntraopPreopSummary | null | undefined): TciPatient | null {
  if (!preop) return null
  return tciPatientFrom({ ageYears: preop.age, ageValue: preop.ageValue, ageUnit: preop.ageUnit, weightKg: preop.weight, heightCm: preop.height, sex: preop.sex })
}
