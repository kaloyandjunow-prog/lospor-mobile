import { volumeEntry } from "@lospor/core/value-checks"
import { ClinicalNumberInput } from "@/components/ClinicalNumberInput"
import { ValueCheck, useValueCheckPatient } from "@/components/ValueCheck"

/**
 * A urine output or a blood loss, in mL. The quick buttons go by weight for a child ("2 mL/kg · 20 mL"), with smaller
 * steps: each sets the whole volume of the case, never adds to it.
 */
export function VolumeInput({ field, value, onChange }: {
  field: "urineMl" | "bloodLossMl"
  value: number | null
  onChange: (value: number | null) => void
}) {
  const entry = volumeEntry(field, useValueCheckPatient())
  return (
    <>
      <ClinicalNumberInput
        value={value} onChange={next => onChange(next ?? null)} unit="mL" min={0} max={20000} step={entry.step}
        quickValues={entry.quick.map(item => item.ml)}
        quickLabels={entry.quick.map(item => item.mlPerKg == null ? String(item.ml) : `${item.mlPerKg} mL/kg · ${item.ml} mL`)}
      />
      <ValueCheck field={field} value={value} />
    </>
  )
}
