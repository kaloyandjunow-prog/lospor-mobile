import { techniqueName } from "@lospor/core/technique-name"
import { colors } from "@/theme/colors"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { getIcd10BodySystem, ICD10_BODY_SYSTEM_ORDER } from "@lospor/core/preop"
import { deriveCaseStage } from "@lospor/core/case-status"
import { resolveIdealBodyWeight } from "@lospor/core/ideal-body-weight"
import type { ClinicalMode, PediatricAgeUnit } from "@lospor/core/pediatric"
import { calculateDrugTotals } from "@lospor/core/intraop-summary"
import { airwayDeviceEntryLines, parseAirwayDeviceEntries } from "@lospor/core/airway-device-entries"
import { localTimeOf } from "@lospor/core/intraop-time"
import { handoverLabel } from "@lospor/core/postop"
import { handoverItemText } from "@lospor/core/handover-limits"
import type {
  CaseDetailDto,
  ClinicalTagDto,
  IntraopKeyEventDto,
  LabResultDto,
  VascularAccessDto,
} from "@lospor/core/case-detail"
import {
  type RiskSeverity,
} from "@lospor/core/risk"
import {
  displayApfelRisk,
  displayRcriRisk,
  displayStopBangRisk,
} from "@lospor/core/risk-band-display"
import {
  calcInfusionTotals as calculateInfusionTotals,
  DEFAULT_INFUSION_WEIGHT_BASIS,
  type TimetableInfusionLike,
  type WeightBasisMap,
} from "@lospor/core/intraop-totals"
import { MONITORING } from "@lospor/core/catalog"
import { displayClinicalCode, toClinicalLocale } from "@/lib/clinical-display"
import type { TciPatient } from "@lospor/core/tci"

export type LabResult = LabResultDto
export type Comorbidity = ClinicalTagDto
export type TaggedItem = ClinicalTagDto
export type VascularAccess = VascularAccessDto
export type KeyEvent = IntraopKeyEventDto

export type CaseData = CaseDetailDto
// ─── Constants ────────────────────────────────────────────────────────────────

export const BODY_SYSTEM_COLORS: Record<string, string> = {
  "Cardiovascular": "#ef4444",
  "Respiratory": "#38bdf8",
  "Neurological / Psychiatric": "#a78bfa",
  "Endocrine / Metabolic": "#fbbf24",
  "Gastrointestinal / Hepatic": "#f97316",
  "Renal / Urological": "#2dd4bf",
  "Haematological": "#fb7185",
  "Musculoskeletal": "#84cc16",
  "Neoplasms": "#f472b6",
  "Infectious diseases": "#d97706",
  "Ophthalmological / ENT": "#22d3ee",
  "Obstetric": "#e879f9",
  "Congenital": "#818cf8",
  "Other": "#94a3b8",
}

export const SYSTEM_ORDER = ICD10_BODY_SYSTEM_ORDER

export type MonitorKey = keyof NonNullable<CaseData["intraop"]>
export const MONITOR_MAP: { key: MonitorKey }[] = MONITORING.map(option => ({
  key: option.field as MonitorKey,
}))

// ─── Utility functions ────────────────────────────────────────────────────────

export function techniqueLabel(code: string, locale: string, sides?: unknown): string {
  return techniqueName(code, locale, { sides })
}

export function positionLabel(code: string, locale: string): string {
  return displayClinicalCode("option:POSITION", code, locale)
}

export function airwayToolLabel(code: string, locale: string): string {
  return displayClinicalCode("option:AIRWAY_MANAGEMENT", code, locale)
}

export const getBodySystem = getIcd10BodySystem

export type RiskLevel = RiskSeverity

/**
 * The band words come from the shared clinical vocabulary, like every other
 * clinical word here, so this app and web say the same thing. The incidence
 * rides on the band from core -- an RCRI of 3 is "High", and "≥ 5.4%" is what
 * makes that mean something at the bedside.
 *
 * These take a locale rather than this app's translator now. There is nothing
 * left to look up in this app's catalogue: the words are clinical vocabulary,
 * and both clients resolve them from the same place.
 */
export function rcriRiskLabel(score: number, locale: string): { label: string; level: RiskLevel } {
  const shown = displayRcriRisk(score, toClinicalLocale(locale))
  return { label: shown.label, level: shown.severity }
}

export function apfelRiskLabel(score: number, locale: string): { label: string; level: RiskLevel } {
  const shown = displayApfelRisk(score, toClinicalLocale(locale))
  return { label: shown.label, level: shown.severity }
}

export function stopBangRiskLabel(score: number, locale: string): { label: string; level: RiskLevel } {
  const shown = displayStopBangRisk(score, toClinicalLocale(locale))
  return { label: shown.label, level: shown.severity }
}

export function riskColor(level: RiskLevel): string {
  if (level === "low") return colors.success
  if (level === "mid") return colors.warning
  return colors.danger
}

export const BODY_SYSTEM_TC: Record<string, ClinicalStringKey> = {
  "Cardiovascular":             "sysCardiovascular",
  "Respiratory":                "sysRespiratory",
  "Neurological / Psychiatric": "sysNeuroPsychiatric",
  "Endocrine / Metabolic":      "sysEndocrineMetabolic",
  "Gastrointestinal / Hepatic": "sysGastroHepatic",
  "Renal / Urological":         "sysRenalUrological",
  "Haematological":             "sysHaematological",
  "Musculoskeletal":            "sysMusculoskeletal",
  "Neoplasms":                  "sysNeoplasms",
  "Infectious diseases":        "sysInfectious",
  "Ophthalmological / ENT":     "sysOphthalmENT",
  "Other":                      "sysOther",
}

export function calcDrugTotals(log: KeyEvent[]): { name: string; unit: string; concentration?: string; total: number }[] {
  return calculateDrugTotals({
    drugs: log
      .filter(event =>
        event.type === "drug"
        && event.name != null
        && event.dose != null,
      )
      .map((event, index) => ({
        colIdx: event.col ?? index,
        name: event.name!,
        dose: String(event.dose),
        unit: event.unit ?? "",
        concentration: typeof event.concentration === "string" ? event.concentration : undefined,
      })),
  })
}

export function getActiveInfusions(log: KeyEvent[]): { name: string; rate: number | string; unit: string }[] {
  const infMap: Record<string, { name: string; rate: number | string; unit: string; stopped: boolean }> = {}
  const sorted = [...log].sort((a, b) => {
    const ta = typeof a.timestamp === "number" ? a.timestamp : parseInt(String(a.timestamp ?? "0"), 10)
    const tb = typeof b.timestamp === "number" ? b.timestamp : parseInt(String(b.timestamp ?? "0"), 10)
    return ta - tb
  })
  for (const ev of sorted) {
    if (!ev.infId) continue
    if (ev.type === "infusion_start") {
      infMap[ev.infId] = { name: ev.name ?? "Infusion", rate: ev.rate ?? 0, unit: ev.unit ?? "ml/h", stopped: false }
    } else if (ev.type === "infusion_rate" && infMap[ev.infId]) {
      infMap[ev.infId].rate = ev.rate ?? infMap[ev.infId].rate
    } else if (ev.type === "infusion_stop" && infMap[ev.infId]) {
      infMap[ev.infId].stopped = true
    }
  }
  return Object.values(infMap).filter(i => !i.stopped)
}

export function formatTimeHHMM(isoString: string): string {
  try {
    const d = new Date(isoString)
    const h = d.getUTCHours().toString().padStart(2, "0")
    const m = d.getUTCMinutes().toString().padStart(2, "0")
    return `${h}:${m}`
  } catch {
    return isoString
  }
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

export function calcCaseIBW(input: {
  clinicalMode?: ClinicalMode
  sex?: string | null
  heightCm?: number | null
  ageValue?: number | null
  ageUnit?: PediatricAgeUnit | null
}): number | null {
  const clinicalMode = input.clinicalMode === "PEDIATRIC" ? "PEDIATRIC" : "ADULT"
  const result = resolveIdealBodyWeight({
    clinicalMode,
    sex: input.sex,
    heightCm: input.heightCm,
    age: clinicalMode === "PEDIATRIC" && input.ageValue != null && input.ageUnit
      ? { value: input.ageValue, unit: input.ageUnit }
      : null,
  })
  return result.available ? result.roundedKg : null
}

// Weight basis for per-kg infusion units — mirrors web INFUSION_WEIGHT_BASIS
export const INFUSION_WEIGHT_BASIS = DEFAULT_INFUSION_WEIGHT_BASIS

/**
 * Infusion totals for the case summary, on the institution's weight basis
 * (its drug library, cached on the device, the bundle before the first sync)
 * and the patient's body surface area -- the same inputs the web form and the
 * printed record use, so the three agree (9.12.3).
 */
export function calcInfusionTotals(
  infusions: TimetableInfusionLike[],
  ibw: number | null,
  tbw: number | null,
  weightBasis: WeightBasisMap = DEFAULT_INFUSION_WEIGHT_BASIS,
  bodySurfaceAreaM2: number | null = null,
  /** For a TCI infusion's model (2026-10-18). */
  tciPatient: TciPatient | null = null,
) {
  return calculateInfusionTotals(infusions, ibw, tbw, weightBasis, bodySurfaceAreaM2, tciPatient)
}

/** A failed or replaced device or line, in the reader's language (10.2.0). */
const STATE_WORDS = { en: { failed: "failed", replaced: "replaced" }, bg: { failed: "неуспешен опит", replaced: "подмяна" } } as const

function caseClock(intraop: { timezone?: string | null } | null | undefined) {
  return (iso: string) => (intraop?.timezone ? localTimeOf(new Date(iso), intraop.timezone) : null) ?? iso.slice(11, 16)
}

/** What follows a line's name once it failed: " · failed 10:42"; nothing for a working line. */
export function failedLineSuffix(line: { failed?: boolean; failedAt?: string | null }, intraop: { timezone?: string | null } | null | undefined, locale: string): string {
  if (!line.failed) return ""
  const words = STATE_WORDS[locale === "bg" ? "bg" : "en"]
  return ` · ${words.failed}${line.failedAt ? ` ${caseClock(intraop)(line.failedAt)}` : ""}`
}

export function formatAirway(intraop: CaseData["intraop"], locale: string): string {
  if (!intraop) return ""
  // 10.2.0: each device its own line, a failed or replaced one kept ("Oral ETT 8 cuffed · failed 10:42").
  const entries = parseAirwayDeviceEntries((intraop as { airwayDeviceEntries?: unknown }).airwayDeviceEntries)
  if (entries.length > 0) {
    const words = STATE_WORDS[locale === "bg" ? "bg" : "en"]
    return airwayDeviceEntryLines(entries, {
      device: code => displayClinicalCode("option:AIRWAY_MANAGEMENT", code, locale),
      attribute: code => displayClinicalCode("clinicalAttribute", code, locale),
      status: status => words[status],
      time: caseClock(intraop as { timezone?: string | null }),
    }).join(" + ")
  }
  const devices = intraop.airwayDevices ?? []
  const firstDevice = devices[0]
  if (!firstDevice) return ""
  const label = displayClinicalCode("option:AIRWAY_MANAGEMENT", firstDevice, locale)
  if (firstDevice === "ORAL_ETT" || firstDevice === "NASAL_ETT") {
    const cuffed = intraop.cuffed
      ? ` ${displayClinicalCode("clinicalAttribute", "cuffed", locale)}`
      : ""
    return `${label} ${intraop.tubeSize ?? "?"}mm${cuffed}`
  }
  if (firstDevice === "LMA") return `${label} ${intraop.tubeSize ?? ""}`.trim()
  if (firstDevice === "DOUBLE_LUMEN_TUBE") {
    const side = typeof intraop.dltSide === "string"
      ? displayClinicalCode("clinicalAttribute", intraop.dltSide.toLowerCase(), locale, { label: intraop.dltSide })
      : ""
    return `${label} ${side} ${intraop.dltType ?? ""} ${intraop.dltSize ?? ""}Fr`.replace(/\s+/g, " ").trim()
  }
  return label
}

/** With the patient's own limits where the item names some: an adult's heart rate is not a newborn's. */
export function formatHandoverItem(code: string, locale: string, ageDays: number | null): string {
  const canonical = handoverLabel(code)
  return handoverItemText(code, displayClinicalCode("option:HANDOVER_ITEM", code, locale, { label: canonical }), ageDays, locale)
}

export function computedDisplayStatus(data: CaseData): string {
  return deriveCaseStage(data)
  // Postop submitted → awaiting review / closure
  // Case ended but no postop yet → awaiting postop documentation
  // Preop complete (diagnosis + procedure + ASA) → awaiting allocation
  // Preop started but not complete
}

export function asaColor(score: string | undefined): string {
  if (!score) return colors.textMuted
  const s = score.toUpperCase()
  if (/^VI/.test(s)) return colors.textMuted
  if (/^V[^I]/.test(s) || s === "V") return colors.danger
  if (/^IV/.test(s)) return "#f97316"
  if (/^III/.test(s)) return colors.warning
  if (/^II[^I]/.test(s) || s.startsWith("II")) return "#84cc16"
  if (/^I[^VE]/.test(s) || s === "I" || s === "IE") return colors.success
  return colors.textMuted
}

// ─── Helper Components ────────────────────────────────────────────────────────

