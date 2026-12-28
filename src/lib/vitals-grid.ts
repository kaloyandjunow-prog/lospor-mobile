import { rowVitalLimits } from "@lospor/core/intraop-summary"
import type { VitalsEntry } from "@lospor/core/intraop-types"
import { fixedHypotension } from "@lospor/core/vital-questions"

/**
 * The vitals grid of the sideways view (10.17.0): one row per sign, one cell per five minutes, coloured by how the
 * reading stands, with the number in it. A cell left empty before now is drawn as a gap, so a missed entry shows.
 */
export type VitalsGridSign =
  | "systolic" | "diastolic" | "map" | "heartRate" | "spO2" | "etco2" | "temp"
  | "bis" | "tofRatio" | "cvp" | "ibpSystolic" | "ibpDiastolic" | "ibpMap"

/** ok and low/high/critical colour the cell; info is a monitor's number with no judgement on it. */
export type VitalsGridTone = "ok" | "low" | "high" | "critical" | "info"

export type VitalsGridVisibility = {
  showEtco2: boolean
  showTemperature: boolean
  showBis: boolean
  showTofRatio: boolean
  showCvp: boolean
  showIbp: boolean
}

const ALWAYS: VitalsGridSign[] = ["systolic", "diastolic", "map", "heartRate", "spO2"]

/**
 * The rows, in the monitor's order: the cuff, the pulse and saturation always; the others when the case has the
 * monitor switched on, or when any reading of it was charted anyway (a number entered is never hidden).
 */
export function vitalsGridSigns(visibility: VitalsGridVisibility, vitals: Iterable<VitalsEntry | undefined>): VitalsGridSign[] {
  const charted = new Set<VitalsGridSign>()
  for (const vital of vitals) {
    if (!vital) continue
    for (const sign of OPTIONAL) if (valueOf(sign, vital) != null) charted.add(sign)
  }
  const on = (sign: VitalsGridSign, shown: boolean) => shown || charted.has(sign)
  return [
    ...ALWAYS,
    ...(on("etco2", visibility.showEtco2) ? ["etco2" as const] : []),
    ...(on("temp", visibility.showTemperature) ? ["temp" as const] : []),
    ...(on("bis", visibility.showBis) ? ["bis" as const] : []),
    ...(on("tofRatio", visibility.showTofRatio) ? ["tofRatio" as const] : []),
    ...(on("cvp", visibility.showCvp) ? ["cvp" as const] : []),
    ...(visibility.showIbp || charted.has("ibpSystolic") || charted.has("ibpDiastolic") || charted.has("ibpMap")
      ? (["ibpSystolic", "ibpDiastolic", "ibpMap"] as const) : []),
  ]
}

const OPTIONAL: VitalsGridSign[] = ["etco2", "temp", "bis", "tofRatio", "cvp", "ibpSystolic", "ibpDiastolic", "ibpMap"]

/** The mean of the cuff: the one the monitor gave, or worked out from the two pressures. */
export function cuffMap(vital: VitalsEntry | undefined): number | undefined {
  if (!vital) return undefined
  if (vital.nibpMap != null) return vital.nibpMap
  if (vital.systolic != null && vital.diastolic != null) return Math.round((vital.systolic + 2 * vital.diastolic) / 3)
  return undefined
}

function arterialMap(vital: VitalsEntry): number | undefined {
  if (vital.ibpMap != null) return vital.ibpMap
  if (vital.ibpSystolic != null && vital.ibpDiastolic != null) return Math.round((vital.ibpSystolic + 2 * vital.ibpDiastolic) / 3)
  return undefined
}

/** The stored value (canonical units: mmHg, °C, ratio 0–1). */
export function valueOf(sign: VitalsGridSign, vital: VitalsEntry | undefined): number | undefined {
  if (!vital) return undefined
  switch (sign) {
    case "map": return cuffMap(vital)
    case "ibpMap": return arterialMap(vital)
    default: return vital[sign] ?? undefined
  }
}

/**
 * How a reading stands. Red follows the row's own critical marks (Core, by the patient's age: in an adult systolic
 * under 90, pulse under 50 or over 130; SpO₂ under 95 and temperature under 35 at any age). A mean under 65 is red
 * in an adult only: a child's pressure is judged by the systolic, and a healthy infant's mean is lower. EtCO₂
 * outside 25–60 is the vitals sheet's warning. Nothing else is judged here: BIS, TOF and CVP are shown as read.
 */
export function vitalsGridTone(sign: VitalsGridSign, value: number, ageDays?: number | null): VitalsGridTone {
  const limits = rowVitalLimits(ageDays)
  switch (sign) {
    case "systolic": case "ibpSystolic": return value < limits.systolicBelow ? "critical" : "ok"
    case "map": case "ibpMap": return fixedHypotension(ageDays)?.sign !== "sbp" && value < 65 ? "critical" : "ok"
    case "heartRate": return value < limits.heartRateBelow ? "low" : value > limits.heartRateAbove ? "high" : "ok"
    case "spO2": return value < 95 ? "critical" : "ok"
    case "temp": return value < 35 ? "low" : "ok"
    case "etco2": return value < 25 ? "low" : value > 60 ? "high" : "ok"
    case "diastolic": case "ibpDiastolic": return "ok"
    default: return "info"
  }
}

/**
 * The columns where an empty cell counts as missed: from the first charted reading to the last finished five
 * minutes (the one running now is still open). Before the first reading nothing was due.
 */
export function vitalsGridDueRange(
  chartRows: readonly number[],
  vitalAt: (col: number) => VitalsEntry | undefined,
  currentCol: number,
): { from: number; to: number } | null {
  const first = chartRows.find(col => hasReading(vitalAt(col)))
  if (first === undefined) return null
  let to: number
  if (currentCol >= 0) to = currentCol - 1
  else {
    // The case is over: up to its last reading.
    to = first
    for (const col of chartRows) if (hasReading(vitalAt(col))) to = col
  }
  return to >= first ? { from: first, to } : null
}

function hasReading(vital: VitalsEntry | undefined): boolean {
  if (!vital) return false
  return vital.systolic != null || vital.heartRate != null || vital.spO2 != null
}

/** What the cell says, in the units the clinician reads. */
export function vitalsGridText(
  sign: VitalsGridSign,
  value: number,
  units: { etco2: (mmHg: number) => number; temp: (celsius: number) => number; cvp: (mmHg: number) => number },
): string {
  switch (sign) {
    case "temp": return units.temp(value).toFixed(1)
    case "etco2": { const shown = units.etco2(value); return Number.isInteger(shown) ? String(shown) : shown.toFixed(1) }
    case "cvp": { const shown = units.cvp(value); return Number.isInteger(shown) ? String(shown) : shown.toFixed(1) }
    case "tofRatio": return String(Math.round(value * 100) / 100)
    default: return String(Math.round(value))
  }
}
