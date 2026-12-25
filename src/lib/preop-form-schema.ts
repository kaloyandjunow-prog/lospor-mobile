import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { Resolver } from "react-hook-form"
import { isTypedMedication } from "@lospor/core/preop-orders"
import { isTypedAllergy } from "@lospor/core/allergens"
import type { ClinicalStringKey } from "@/i18n/clinical-strings"
import { formatMessage } from "@/i18n/locale"
import type { TagItem } from "@/components/SearchTagInput"
import { z } from "zod"
import {
  CLINICAL_NUMBER_RULES,
  evaluatePreopReadiness,
  validatePreopPatch,
  type ClinicalValidationResult,
  type PreopVitalsRequirement,
} from "@lospor/core/clinical-validation"

const preopNumber = (field: string) => {
  const rule = CLINICAL_NUMBER_RULES.preop[field]
  if (!rule) throw new Error(`Missing Core number rule for preop.${field}`)
  return z.number().min(rule.min).max(rule.max)
}

function addCoreIssues(
  result: ClinicalValidationResult,
  ctx: z.RefinementCtx,
): void {
  for (const issue of result.issues) {
    ctx.addIssue({
      code: "custom",
      path: issue.path,
      // Stable code only. The active app locale turns this into clinician-facing
      // copy at the form boundary, so schema validation never leaks English.
      message: issue.code,
    })
  }
}

const preopFormObject = z.object({
  clinicalMode: z.enum(["ADULT", "PEDIATRIC"]).default("ADULT"),
  // API-owned definition-driven answers. The PWA’s specialized controls
  // round-trip these rows and never invent a second question catalog.
  preopAnswers: z.array(z.object({
    stableKey: z.string().min(1),
    state: z.enum(["YES", "NO", "UNKNOWN", "NOT_APPLICABLE"]),
    optionKey: z.string().nullable().optional(),
    valueText: z.string().nullable().optional(),
    valueNumber: z.number().nullable().optional(),
    valueDate: z.string().datetime().nullable().optional(),
  }).passthrough()).default([]),
  // nullable, not merely optional. Switching a case out of pediatric mode has
  // to clear the stored precise age, and only an explicit null survives into
  // the patch -- undefined is dropped before it reaches the wire.
  ageYears: preopNumber("ageYears").nullable().optional(),
  ageValue: preopNumber("ageValue").nullable().optional(),
  ageUnit: z.enum(["DAYS", "MONTHS", "YEARS"]).nullable().optional(),
  sex: z.enum(["MALE", "FEMALE", "OTHER"]),
  heightCm: preopNumber("heightCm"),
  weightKg: preopNumber("weightKg"),
  bloodType: z.enum(["A", "B", "AB", "O"]).optional(),
  rhFactor: z.enum(["POSITIVE", "NEGATIVE"]).optional(),

  // `source` ("manual" | "ai-scan" | "import") is per-item provenance shared
  // with the web client and read by the API. It is optional and appears on
  // every tag-shaped item below so it is not stripped by these otherwise-
  // closed inline schemas before the request is built.
  diagnoses: z.array(z.object({ label: z.string(), code: z.string().optional(), system: z.string().optional(), labelEn: z.string().optional(), labelBg: z.string().optional(), source: z.enum(["manual", "ai-scan", "import"]).optional() })).default([]),
  // system, group, domain and description carry the exact ICD-10-PCS operation
  // when one was chosen (@lospor/core/procedure-codes); labelEn to descriptionBg
  // its names in both languages. A field left out here is dropped on "Continue".
  // The planned procedure is not yet known: decided during surgery (10.0.0).
  procedureUndetermined: z.boolean().default(false),
  procedures: z.array(z.object({ label: z.string(), code: z.string().optional(), system: z.string().optional(), group: z.string().optional(), domain: z.string().optional(), description: z.string().optional(), labelEn: z.string().optional(), labelBg: z.string().optional(), domainBg: z.string().optional(), descriptionBg: z.string().optional(), sub: z.string().optional(), sourceLabel: z.string().optional(), sourceVocabulary: z.string().optional(), suggestedCodes: z.array(z.string()).optional(), imported: z.record(z.string(), z.unknown()).optional(), source: z.enum(["manual", "ai-scan", "import"]).optional() })).default([]),
  highRiskSurgery: z.boolean().default(false),
  elective: z.boolean().default(false),
  emergencySurgery: z.boolean().default(false),

  comorbidities: z.array(z.object({ label: z.string(), code: z.string().optional(), sub: z.string().optional(), system: z.string().optional(), labelEn: z.string().optional(), labelBg: z.string().optional(), source: z.enum(["manual", "ai-scan", "import"]).optional() })).default([]),
  currentMedications: z.array(z.object({ label: z.string(), inn: z.string().optional(), atcCode: z.string().optional(), source: z.enum(["manual", "ai-scan", "import"]).optional() })).default([]),

  allergies: z.boolean().nullable().default(null),
  latexAllergy: z.boolean().nullable().default(null),
  allergyDetails: z.array(z.object({ label: z.string(), inn: z.string().optional(), atcCode: z.string().optional(), source: z.enum(["manual", "ai-scan", "import"]).optional() })).default([]),
  familyAnesthesiaProblems: z.boolean().nullable().default(null),
  familyAnesthesiaDetails: z.string().max(500).optional(),
  // The patient's own anaesthetic history, beside the family history above.
  unexplainedAnaesthesiaComplications: z.boolean().nullable().default(null),
  malignantHyperthermiaHistory: z.boolean().nullable().default(null),
  dentalProsthetics: z.boolean().nullable().default(null),
  looseTeeth: z.boolean().nullable().default(null),
  smoking: z.boolean().nullable().default(null),
  substanceAbuse: z.boolean().nullable().default(null),

  bpSystolic: preopNumber("bpSystolic").nullable().optional(),
  bpDiastolic: preopNumber("bpDiastolic").nullable().optional(),
  heartRate: preopNumber("heartRate").nullable().optional(),
  heartArrhythmia: z.boolean().nullable().default(null),
  spO2: preopNumber("spO2").nullable().optional(),
  temperature: preopNumber("temperature").nullable().optional(),
  respiratoryRate: preopNumber("respiratoryRate").nullable().optional(),
  bpUnobtainable: z.boolean().default(false),
  heartRateUnobtainable: z.boolean().default(false),
  spO2Unobtainable: z.boolean().default(false),
  temperatureUnobtainable: z.boolean().default(false),
  respiratoryRateUnobtainable: z.boolean().default(false),
  physicalExamReport: z.string().max(500).optional(),

  mallampati: z.enum(["I", "II", "III", "IV"]).optional(),
  mouthOpeningCm: preopNumber("mouthOpeningCm").nullable().optional(),
  thyromental: preopNumber("thyromental").nullable().optional(),
  neckMobility: z.enum(["FULL", "LIMITED", "FIXED"]).optional(),
  upperLipBiteTest: z.enum(["CLASS_I", "CLASS_II", "CLASS_III"]).optional(),
  cormackLehane: z.enum(["I", "IIa", "IIb", "III", "IV"]).optional(),
  retrognathia: z.boolean().nullable().default(null),
  prominentIncisors: z.boolean().nullable().default(null),
  facialHair: z.boolean().nullable().default(null),
  difficultAirwayHistory: z.boolean().nullable().default(null),
  difficultAirwayNotes: z.string().max(500).optional(),
  // The anaesthetist's overall airway judgement, not derived from the
  // predictors above — it is what prediction-versus-outcome studies compare
  // against the Cormack-Lehane grade actually found.
  anticipatedDifficultAirway: z.boolean().nullable().default(null),
  airwayUnobtainable: z.boolean().default(false),

  rcriIschemicHeart: z.boolean().nullable().default(null),
  rcriCHF: z.boolean().nullable().default(null),
  rcriCVD: z.boolean().nullable().default(null),
  rcriInsulinDM: z.boolean().nullable().default(null),
  rcriCreatinine: z.boolean().nullable().default(null),
  apfelPONVHistory: z.boolean().nullable().default(null),
  apfelPostopOpioids: z.boolean().nullable().default(null),
  stopbangSnoring: z.boolean().nullable().default(null),
  stopbangTired: z.boolean().nullable().default(null),
  stopbangObserved: z.boolean().nullable().default(null),
  stopbangBP: z.boolean().nullable().default(null),
  stopbangNeck: z.boolean().nullable().default(null),

  povocSurgeryAtLeast30Minutes: z.boolean().nullable().default(null),
  povocAgeAtLeast3Years: z.boolean().nullable().default(null),
  povocStrabismusSurgery: z.boolean().nullable().default(null),
  povocHistory: z.boolean().nullable().default(null),
  povocScore: preopNumber("povocScore").nullable().optional(),
  povocRiskPercent: preopNumber("povocRiskPercent").nullable().optional(),
  coldsApplicable: z.boolean().default(false),
  coldsScore: preopNumber("coldsScore").nullable().optional(),
  coldsCurrentSymptoms: z.enum(["NONE", "MILD", "MODERATE_OR_SEVERE"]).optional(),
  coldsOnset: z.enum(["MORE_THAN_4_WEEKS", "TWO_TO_4_WEEKS", "LESS_THAN_2_WEEKS"]).optional(),
  coldsLungDisease: z.enum(["NONE", "MILD", "MODERATE_OR_SEVERE"]).optional(),
  coldsAirwayDevice: z.enum(["FACE_MASK_OR_NONE", "SUPRAGLOTTIC", "TRACHEAL_TUBE"]).optional(),
  coldsSurgery: z.enum(["NON_AIRWAY", "MINOR_AIRWAY", "MAJOR_AIRWAY"]).optional(),
  // The anaesthesia planned at the preop visit (optional), in the intraop menus (Core preop-plan).
  plannedAnaesthesia: z.object({
    techniques: z.array(z.string()).optional(),
    airwayDevices: z.array(z.string()).optional(),
    airwayTools: z.array(z.string()).optional(),
    vascularAccesses: z.array(z.object({ site: z.string() }).passthrough()).optional(),
    postopVentilation: z.boolean().optional(),
  }).optional(),
  pediatricFasting: z.array(z.object({
    category: z.enum(["CLEAR_FLUIDS", "BREAST_MILK", "INFANT_FORMULA_UNDER_1_YEAR", "SOLID_FOOD_OR_COW_MILK"]),
    // Nil-by-mouth assignment: this intake stops so many hours before surgery.
    hoursBefore: z.number().min(0).max(24),
    policyId: z.string(),
    policyVersion: z.string(),
  })).default([]),
  // Nil by mouth for adults (10.14.0), the same shape with the adult intakes.
  adultFasting: z.array(z.object({
    category: z.enum(["CLEAR_FLUIDS", "NON_HUMAN_MILK", "LIGHT_MEAL", "FATTY_MEAL"]),
    hoursBefore: z.number().min(0).max(24),
    policyId: z.string(),
    policyVersion: z.string(),
  })).default([]),
  // An emergency records the last intake instead (10.14.0), or that nobody knows it.
  fastingIntake: z.array(z.object({ category: z.string(), lastAt: z.string() })).default([]),
  fastingIntakeUnknown: z.boolean().nullable().optional(),

  // Ward orders and medication instructions (1.7.0). The server keeps each as
  // a row of its own; the rows it sends back carry their labels and status,
  // which pass through untouched.
  preopWardOrders: z.array(z.object({
    optionKey: z.string(),
    specialtyKey: z.string().nullable().optional(),
    labTest: z.string().nullable().optional(),
  }).passthrough()).default([]),
  // Premedication ordered at the preop visit, each phase in the picker's words.
  preopPremedicationOrders: z.object({
    DAY_BEFORE: z.string().nullable().optional(),
    MORNING: z.string().nullable().optional(),
  }).default({}),
  preopMedicationInstructions: z.array(z.object({
    id: z.string(),
    optionKey: z.string(),
    medicationLabel: z.string(),
    medicationInn: z.string().nullable().optional(),
    medicationAtc: z.string().nullable().optional(),
    hoursBefore: z.number().int().nullable().optional(),
  }).passthrough()).default([]),

  asaScore: z.enum(["I", "II", "III", "IV", "V", "VI"]),
  teamNotes: z.string().max(500).optional(),
  notes: z.string().optional(),
  aiOptIn: z.boolean().default(false),
  // Labs additionally carry `takenAt`, the draw time, distinct from when the
  // row was entered into the form.
  labResults: z.array(z.object({
    id: z.string().max(200).optional(),
    test: z.string(),
    value: z.string(),
    unit: z.string(),
    source: z.enum(["manual", "ai-scan", "import"]).optional(),
    takenAt: z.string().datetime().optional(),
  })).default([]),
})

/**
 * The form schema with the hospital's preop vitals rule for this population
 * (10.6.0). The rule arrives with the case read, after the form exists, so the
 * screen builds the schema at validation time. Without one all three vitals
 * are required, as before.
 */
export function preopFormSchemaFor(vitals?: PreopVitalsRequirement) {
  return preopFormObject.superRefine((d, ctx) => {
    addCoreIssues(validatePreopPatch(d), ctx)
    addCoreIssues(evaluatePreopReadiness(d, vitals), ctx)
  })
}

export const preopFormSchema = preopFormSchemaFor()

export type PreopFormInput = z.input<typeof preopFormSchema>
export type PreopFormData = z.output<typeof preopFormSchema>

export type PreopSection =
  | "patient"
  /** AI assistance: consent and the advisor, its own section after the patient (10.4.1). */
  | "ai"
  | "case"
  | "history"
  | "meds"
  | "anamnesis"
  | "exam"
  | "airway"
  | "labs"
  | "risk"
  | "planned"
  | "fasting"
  | "wardOrders"
  | "medInstructions"
  | "premedication"

/**
 * The preop form's resolver, under the hospital's vitals rule (10.6.0).
 *
 * The rule arrives with the profile, after the form exists, so the resolver
 * reads it from `rule` each time it validates; usePreopProfile keeps `rule`
 * current. Until a profile is seen all three vitals are required.
 */
export function usePreopVitalsResolver(): {
  resolver: Resolver<PreopFormInput, unknown, PreopFormData>
  rule: { current: PreopVitalsRequirement | undefined }
} {
  const rule = useRef<PreopVitalsRequirement | undefined>(undefined)
  const resolver: Resolver<PreopFormInput, unknown, PreopFormData> = (values, context, options) =>
    zodResolver(preopFormSchemaFor(rule.current))(values, context, options)
  return { resolver, rule }
}

/**
 * The extra row of a diagnosis or comorbidity field where the hospital lets it be typed as written (10.9.2, the web's since
 * 10.9.0): what was typed is the last row of the dropdown, and a comma makes each part its own pill. Such a pill carries no ICD-10
 * code and is marked as typed; it is exported as the text that was written.
 */
export function diagnosisFreeTextRow(tc: (key: ClinicalStringKey) => string) {
  return {
    label: (typed: string) => formatMessage(tc("medicationAddTyped"), { typed }),
    typedMark: tc("medicationTypedMark"),
    isTyped: (item: TagItem) => item.typed === true,
  }
}

/** A saved diagnosis or comorbidity as the search field shows it: one with no code was typed. */
export function diagnosisToTag(item: { code?: string; label: string; system?: string; labelEn?: string; labelBg?: string }): TagItem {
  return item.code
    ? { code: item.code, label: item.label, system: item.system, labelEn: item.labelEn, labelBg: item.labelBg }
    : { code: item.label, label: item.label, typed: true }
}

/** The field's pills as saved: a typed one is just its text, with no code and no system. */
export function typedTagsWithoutCode<T extends TagItem>(items: T[], coded: (item: T) => Record<string, unknown>): Record<string, unknown>[] {
  return items.map(item => (item.typed ? { label: item.label } : coded(item)))
}

/** The allergy search's last row (10.18.0): always there, an allergy that is in no list has to be recordable. */
export function allergyFreeTextRow(tc: (key: ClinicalStringKey) => string) {
  return { ...medicationFreeTextRow(tc), isTyped: (item: TagItem) => isTypedAllergy(item) }
}

/** The medication search's last row, where the hospital lets a medication be typed as written (10.6.0). */
export function medicationFreeTextRow(tc: (key: ClinicalStringKey) => string) {
  return {
    label: (typed: string) => formatMessage(tc("medicationAddTyped"), { typed }),
    typedMark: tc("medicationTypedMark"),
    isTyped: (item: TagItem) => isTypedMedication(item),
  }
}
