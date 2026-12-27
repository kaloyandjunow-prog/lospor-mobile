import { Controller, type Control, type FieldErrors } from "react-hook-form"
import { usualBodySize } from "@lospor/core/usual-values"
import { ClinicalNumberInput } from "@/components/ClinicalNumberInput"
import { ValueCheck } from "@/components/ValueCheck"
import { Field } from "@/components/ui"
import type { ClinicalStringKey } from "@/i18n/clinical-strings"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { localizedPreopValidationMessage } from "@/lib/preop-validation-messages"
import { convertedMeasurement, type UnitPrefs } from "@/lib/use-converted-measurement"

type Range = { min: number; max: number; step: number } | null | undefined

/** Height and weight. An empty wheel stands on the usual size for the age; only what is chosen on it is recorded. */
export function PreopBodySizeFields({ control, errors, tc, unitPrefs, ageYears, pediatricMode, heightRange, weightRange }: {
  control: Control<PreopFormInput>
  errors: FieldErrors<PreopFormInput>
  tc: (key: ClinicalStringKey) => string
  unitPrefs: UnitPrefs
  ageYears: number | null | undefined
  pediatricMode: boolean
  heightRange: Range
  weightRange: Range
}) {
  const usualSize = usualBodySize(ageYears, pediatricMode)
  return (
    <>
      <Field label={tc("heightCm")} required error={localizedPreopValidationMessage(errors.heightCm?.message, tc)}>
        <Controller control={control} name="heightCm" render={({ field }) => {
          const cv = convertedMeasurement("height", unitPrefs, field.value, field.onChange, pediatricMode ? 20 : heightRange?.min ?? 30, pediatricMode ? 280 : heightRange?.max ?? 250, heightRange?.step ?? 1)
          return <>
            <ClinicalNumberInput value={cv.value} onChange={cv.onChange} min={cv.min} max={cv.max} step={cv.step} precision={cv.precision} unit={cv.unit} placeholder={tc("heightPlaceholder")} showSteppers={false} startAt={convertedMeasurement("height", unitPrefs, usualSize.heightCm, () => {}, 20, 280, 1).value} />
            <ValueCheck field="heightCm" value={field.value} />
          </>
        }} />
      </Field>
      <Field label={tc("weightKg")} required error={localizedPreopValidationMessage(errors.weightKg?.message, tc)}>
        <Controller control={control} name="weightKg" render={({ field }) => {
          // Paediatric weight starts at 0.1 kg and moves in tenths; the
          // ceiling stays the API's, as the web form does. It was 700 kg
          // here, which no child approaches and which made the wheel
          // seven times longer than it needed to be.
          const cv = convertedMeasurement("weight", unitPrefs, field.value, field.onChange, pediatricMode ? 0.1 : weightRange?.min ?? 0.5, weightRange?.max ?? 250, pediatricMode ? 0.1 : weightRange?.step ?? 1)
          return <>
            <ClinicalNumberInput value={cv.value} onChange={cv.onChange} min={cv.min} max={cv.max} step={cv.step} precision={cv.precision} unit={cv.unit} placeholder={tc("weightPlaceholder")} showSteppers={false} startAt={convertedMeasurement("weight", unitPrefs, usualSize.weightKg, () => {}, 0.1, 250, 0.1).value} />
            <ValueCheck field="weightKg" value={field.value} />
          </>
        }} />
      </Field>
    </>
  )
}
