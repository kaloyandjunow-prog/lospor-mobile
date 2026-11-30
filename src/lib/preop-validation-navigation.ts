import type { PreopSection } from "@/lib/preop-form-schema"
import { PEDIATRIC_PREOP_LABELS } from "@/components/preop/pediatric-preop-labels"
import { evaluatePreopReadiness, validatePreopPatch, type PreopVitalsRequirement } from "@lospor/core/clinical-validation"

export const PREOP_REQUIRED_FIELD_SECTION: Record<string, PreopSection> = {
  ageYears: "patient",
  ageValue: "patient",
  sex: "patient",
  heightCm: "patient",
  weightKg: "patient",
  diagnoses: "case",
  procedures: "case",
  bpSystolic: "exam",
  bpDiastolic: "exam",
  heartRate: "exam",
  respiratoryRate: "exam",
  mallampati: "airway",
  asaScore: "risk",
  // A COLDS answer the form refused is shown where it is answered (10.9.2), never as a notice that names nothing.
  coldsCurrentSymptoms: "risk",
  coldsOnset: "risk",
  coldsLungDisease: "risk",
  coldsAirwayDevice: "risk",
  coldsSurgery: "risk",
}

/** The COLDS answers by name, for the notice a refused one is listed in. */
export function coldsFieldLabels(language: "en" | "bg"): PreopRequiredFieldLabels {
  const labels = PEDIATRIC_PREOP_LABELS[language]
  return {
    coldsCurrentSymptoms: `COLDS: ${labels.currentSymptoms}`,
    coldsOnset: `COLDS: ${labels.onset}`,
    coldsLungDisease: `COLDS: ${labels.lungDisease}`,
    coldsAirwayDevice: `COLDS: ${labels.airwayDevice}`,
    coldsSurgery: `COLDS: ${labels.surgery}`,
  }
}

export type PreopRequiredFieldLabels = Partial<Record<keyof typeof PREOP_REQUIRED_FIELD_SECTION, string>>

export function preopRequiredFieldLabel(key: string, labels: PreopRequiredFieldLabels): string {
  return labels[key as keyof typeof PREOP_REQUIRED_FIELD_SECTION] ?? key
}

export function preopInvalidSubmitMessage(
  invalidKeys: string[],
  labels: PreopRequiredFieldLabels,
  intro: string
): string {
  return `${intro}\n\n${invalidKeys.map((key) => `- ${preopRequiredFieldLabel(key, labels)}`).join("\n")}`
}

/**
 * Every required field still missing, in form order, so Continue names them
 * all at once and jumps to the first.
 *
 * zod runs the Core readiness refinement only once the basic fields parse, so
 * the form's own errors listed Sex/Height/Weight/ASA and the age, diagnosis,
 * procedure, vitals and Mallampati came one notice later (found on the
 * appliance, 1.5.0). Core is asked directly here and the two lists merged.
 */
export function preopMissingFieldKeys(invalidKeys: string[], values: Record<string, unknown>, vitals?: PreopVitalsRequirement): string[] {
  const core = [...validatePreopPatch(values).issues, ...evaluatePreopReadiness(values, vitals).issues]
    .map(issue => issue.path[0])
    .filter((key): key is string => Boolean(key))
  const order = Object.keys(PREOP_REQUIRED_FIELD_SECTION)
  const rank = (key: string) => { const at = order.indexOf(key); return at < 0 ? order.length : at }
  return [...new Set([...invalidKeys, ...core])].sort((a, b) => rank(a) - rank(b))
}
