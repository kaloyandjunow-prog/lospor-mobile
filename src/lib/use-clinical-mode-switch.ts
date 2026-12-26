import { useRef } from "react"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { MODE_AGE_FIELDS, MODE_VITAL_FIELDS, valuesToBringBack, type ModeValues } from "@lospor/core/clinical-mode-switch"
import type { ClinicalMode, PediatricAgeUnit } from "@lospor/core/pediatric"
import type { PreopFormInput } from "@/lib/preop-form-schema"

/** The switch between an adult and a child: what it clears, what it keeps, and what it brings back when switched again. */
export function useClinicalModeSwitch({ control, setValue, mode, ageValue, ageUnit, ageYears, pediatricModeEnabled, pediatricRecordLocked }: {
  control: Control<PreopFormInput>
  setValue: UseFormSetValue<PreopFormInput>
  mode: ClinicalMode
  ageValue: number | null | undefined
  ageUnit: PediatricAgeUnit
  ageYears: number | null | undefined
  pediatricModeEnabled: boolean
  pediatricRecordLocked: boolean
}): (next: ClinicalMode) => void {
  // What each kind of patient held, so a tap on the wrong one can be taken back (Core clinical-mode-switch).
  const held = useRef<Partial<Record<ClinicalMode, ModeValues>>>({})
  const modeValues = useWatch({ control, name: [...MODE_AGE_FIELDS, ...MODE_VITAL_FIELDS] })

  function selectMode(next: ClinicalMode) {
    const now = Object.fromEntries([...MODE_AGE_FIELDS, ...MODE_VITAL_FIELDS].map((field, index) => [field, modeValues[index]])) as ModeValues
    if (next === mode) return
    if (!changeMode(next)) return
    held.current[mode] = now
    for (const [field, value] of valuesToBringBack(next, held.current[next], now)) setValue(field, value as never, { shouldDirty: true })
  }

  function changeMode(next: ClinicalMode): boolean {
    if (next === "PEDIATRIC" && !pediatricModeEnabled) return false
    if (pediatricRecordLocked) return false
    setValue("clinicalMode", next, { shouldDirty: true })
    setValue("aiOptIn", false, { shouldDirty: true })
    if (next === "PEDIATRIC") {
      const currentYears = ageYears != null && ageYears < 18 ? ageYears : undefined
      setValue("ageUnit", "YEARS", { shouldDirty: true })
      setValue("ageValue", currentYears, { shouldDirty: true })
      setValue("ageYears", currentYears, { shouldDirty: true })
      setValue("bpSystolic", undefined, { shouldDirty: true })
      setValue("bpDiastolic", undefined, { shouldDirty: true })
      setValue("heartRate", undefined, { shouldDirty: true })
      setValue("spO2", undefined, { shouldDirty: true })
      setValue("temperature", undefined, { shouldDirty: true })
      setValue("respiratoryRate", undefined, { shouldDirty: true })
      return true
    }
    setValue("ageYears", ageValue != null && ageUnit === "YEARS" ? ageValue : null, { shouldDirty: true })
    setValue("ageValue", null, { shouldDirty: true }) // null, never undefined: undefined is dropped from the patch
    setValue("ageUnit", null, { shouldDirty: true })  // and the server then keeps the pediatric age it has
    setValue("pediatricFasting", [], { shouldDirty: true })
    setValue("coldsApplicable", false, { shouldDirty: true })
    return true
  }

  return selectMode
}
