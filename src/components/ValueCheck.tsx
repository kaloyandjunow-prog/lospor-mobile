import { createContext, useContext, useMemo, type ReactNode } from "react"
import { Text, View } from "react-native"
import { useWatch, type Control, type FieldValues, type Path } from "react-hook-form"
import type { AirwayPatient } from "@lospor/core/airway-smart"
import { labCheck, pressureOrderCheck, tubeSizeCheck, usualVital, valueCheck, valueCheckPatient, type CheckedField, type UsualVital, type ValueCheckPatient } from "@lospor/core/value-checks"
import type { IntraopPreopSummary } from "@/lib/intraop-preop-summary"
import { usePreferences } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

/**
 * "Are you sure?" under a field, in amber. Core decides when and says it (value-checks); it never stops a save. Whose
 * values they are comes from the context, because the limits go by age and weight and the fields sit deep in the screens.
 */
export type CheckedPreop = {
  clinicalMode?: string | null
  ageYears?: number | null
  ageValue?: number | null
  ageUnit?: "DAYS" | "MONTHS" | "YEARS" | null
  weightKg?: number | null
  heightCm?: number | null
  sex?: string | null
}

const PatientContext = createContext<ValueCheckPatient>({ ageDays: null })

export function valueCheckPatientOf(preop: CheckedPreop): ValueCheckPatient {
  const pediatric = preop.clinicalMode === "PEDIATRIC"
  // An adult is entered in years; a value left from the pediatric age must not make them a child.
  const age = preop.ageValue != null && (pediatric || preop.ageYears == null) ? { value: preop.ageValue, unit: preop.ageUnit ?? "YEARS" as const } : null
  const airway: AirwayPatient = {
    clinicalMode: pediatric ? "PEDIATRIC" : "ADULT", ageYears: preop.ageYears ?? null, age,
    weightKg: preop.weightKg ?? null, heightCm: preop.heightCm ?? null, sex: preop.sex ?? null,
  }
  return valueCheckPatient({ ageValue: age?.value, ageUnit: age?.unit, ageYears: preop.ageYears, weightKg: preop.weightKg }, airway)
}

export function ValueCheckProvider({ clinicalMode, ageYears, ageValue, ageUnit, weightKg, heightCm, sex, children }: CheckedPreop & { children: ReactNode }) {
  const patient = useMemo(
    () => valueCheckPatientOf({ clinicalMode, ageYears, ageValue, ageUnit, weightKg, heightCm, sex }),
    [clinicalMode, ageYears, ageValue, ageUnit, weightKg, heightCm, sex],
  )
  return <PatientContext.Provider value={patient}>{children}</PatientContext.Provider>
}

/** The same during surgery, where the preop visit is kept under its own shorter names. */
export function IntraopValueChecks({ preop, children }: { preop: IntraopPreopSummary | null | undefined; children: ReactNode }) {
  return (
    <ValueCheckProvider clinicalMode={preop?.clinicalMode} ageYears={preop?.age} ageValue={preop?.ageValue} ageUnit={preop?.ageUnit}
      weightKg={preop?.weight} heightCm={preop?.height} sex={preop?.sex}>
      {children}
    </ValueCheckProvider>
  )
}

export const useValueCheckPatient = () => useContext(PatientContext)

/** Where + and − begin in an empty vital sign, in the unit on the screen. */
export function useUsualVital(field: UsualVital | undefined, unit: string): number | undefined {
  const { ageDays } = useValueCheckPatient()
  if (!field) return undefined
  const usual = usualVital(field, ageDays)
  return field === "temperature" && unit.includes("F") ? Math.round((usual * 1.8 + 32) * 10) / 10 : usual
}

export function useValueCheck(field: CheckedField, value: unknown): string | null {
  return valueCheck(field, value, useValueCheckPatient(), usePreferences().language)
}

function CheckLine({ text }: { text: string | null }) {
  return text ? <Text testID="value-check" style={{ color: colors.warning, fontSize: 12, lineHeight: 16, marginTop: 6 }}>{text}</Text> : null
}

export function ValueCheck({ field, value }: { field: CheckedField; value: unknown }) {
  return <CheckLine text={useValueCheck(field, value)} />
}

/** Under both pressures, one line: a swapped pair is said before an unusual systolic. */
export function PressureCheck<T extends FieldValues>({ control, systolic, diastolic }: { control: Control<T>; systolic: Path<T>; diastolic: Path<T> }) {
  const [sys, dia] = useWatch({ control, name: [systolic, diastolic] }) as unknown[]
  const { language } = usePreferences()
  const unusual = useValueCheck("systolic", sys)
  const text = pressureOrderCheck(sys, dia, language) ?? unusual
  // The steppers above keep a gap below themselves.
  return text ? <View style={{ marginTop: -12, marginBottom: 14 }}><CheckLine text={text} /></View> : null
}

export function LabCheck({ test, value, unit }: { test: string; value: number | null; unit: string }) {
  return <CheckLine text={labCheck(test, value, unit, usePreferences().language)} />
}

/** `size` as the field holds it: the classic list keeps text, the smart panel a number. */
export function TubeSizeCheck({ device, size, patient }: { device: string; size: unknown; patient?: AirwayPatient }) {
  const own = useValueCheckPatient().airway
  const number = size == null || size === "" ? null : Number(size)
  return <CheckLine text={tubeSizeCheck(device, number, patient ?? own, usePreferences().language)} />
}
