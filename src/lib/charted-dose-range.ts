import { normalizeAdministrationRoute } from "@lospor/core/clinical-rule-vocabulary"
import type { DrugSheet } from "@/components/intraop/DrugSheet"
import { resolveDrugSheetPediatric } from "@/lib/drug-sheet-pediatric"
import type { LogEvent } from "@/lib/intraop-log-event"

type DrugContext = Pick<Parameters<typeof DrugSheet>[0],
  "prospectiveGuidanceEnabled" | "pediatricMode" | "patientAge" | "patientWeightKg" | "patientHeightCm" | "patientSex"
  | "pediatricDrugProfiles" | "routeProfiles" | "baseProfiles">

/**
 * The range of a drug already charted, for this patient and its route: what the
 * drug sheet would have offered. Null where none is known, or guidance is off.
 */
export function chartedDoseRange(event: LogEvent | null, drug: DrugContext): { min: number; max: number; unit: string; cautionAbove?: number } | null {
  if (event?.type !== "drug" || !event.name || !drug.prospectiveGuidanceEnabled) return null
  const route = event.drugRoute ? normalizeAdministrationRoute(event.drugRoute) ?? event.drugRoute : undefined
  if (drug.pediatricMode) {
    const { surface } = resolveDrugSheetPediatric({
      medicationKey: event.name, route, age: drug.patientAge ?? null, weightKg: drug.patientWeightKg, heightCm: drug.patientHeightCm,
      sex: drug.patientSex, drugProfiles: drug.pediatricDrugProfiles ?? [], doseProfiles: [],
    })
    return surface && (!route || surface.route === route) ? { min: surface.min, max: surface.max, unit: surface.unit } : null
  }
  const byRoute = drug.routeProfiles?.[event.name]
  const key = byRoute && route ? Object.keys(byRoute).find(name => (normalizeAdministrationRoute(name) ?? name) === route) : undefined
  const profile = key ? byRoute?.[key] : drug.baseProfiles?.[event.name]
  return profile?.unit ? { min: profile.min, max: profile.max, unit: profile.unit, ...(profile.cautionAbove == null ? {} : { cautionAbove: profile.cautionAbove }) } : null
}
