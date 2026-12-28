import { useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import { VitalStepper } from "@/components/VitalStepper"
import { formatMessage } from "@/i18n/locale"
import { displayClinicalCode } from "@/lib/clinical-display"
import { usePreferences } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"

export type OpenFluidTotal = { row: FluidProductTotal; volumeMl: number | null }

/**
 * "Total given (by hand)": one row for each fluid given, stopped ones too, with bags, rates and boluses together. A number
 * entered here replaces what the chart adds up to; what is given later is added on top (Core's fluidProductTotals).
 * The same rows on the Fluids tab and at case end.
 */
export function FluidTotalsEditor({ rows, onSet, onDraft }: {
  rows: readonly FluidProductTotal[]
  /** null goes back to the calculated amount. Without it the rows are read-only. */
  onSet?: (row: FluidProductTotal, volumeMl: number | null) => void
  /** What stands in an open box before Done, for a window whose own Confirm must not lose it. */
  onDraft?: (open: OpenFluidTotal | null) => void
}) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const [draft, setOpen] = useState<{ key: string; volumeMl: number | null } | null>(null)
  const setDraft = (next: { key: string; volumeMl: number | null } | null) => {
    setOpen(next)
    const row = next && rows.find(item => item.key === next.key)
    onDraft?.(row ? { row, volumeMl: next.volumeMl } : null)
  }
  if (rows.length === 0) return null
  return (
    <View testID="fluid-totals" style={{ marginTop: 8 }}>
      <Text style={{ color: shade("#94a3b8"), fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 4 }}>{tc("fluidTotalManualTitle")}</Text>
      {rows.map(row => {
        const name = [displayClinicalCode("option:INTRAOP_FLUID", row.name, language, { label: row.name }), row.concentration].filter(Boolean).join(" ")
        const editing = draft?.key === row.key ? draft : null
        const calculated = formatMessage(tc("fluidTotalCalculated"), { volume: String(row.calculatedMl) })
        return (
          <View key={row.key} testID={`fluid-total-row-${row.key}`} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: shade("#16202e") }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: shade("#cbd5e1"), fontSize: 13, fontWeight: "600" }}>{name}</Text>
                {row.manualMl != null || editing ? (
                  <Text style={{ color: shade("#94a3b8"), fontSize: 12, marginTop: 2 }}>
                    {row.manualMl != null ? <Text style={{ color: shade("#fbbf24"), fontWeight: "700" }}>{tc("fluidTotalByHand")} · </Text> : null}{calculated}
                  </Text>
                ) : null}
              </View>
              {editing ? null : (
                <Text testID={`fluid-total-value-${row.key}`} style={{ color: shade("#93c5fd"), fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{row.countedMl} mL</Text>
              )}
              {onSet && !editing ? (
                <TouchableOpacity testID={`fluid-total-edit-${row.key}`} accessibilityRole="button" accessibilityLabel={`${name}. ${tc("fluidEditLabel")}`}
                  onPress={() => setDraft({ key: row.key, volumeMl: row.countedMl })} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
                  <Text style={{ color: shade("#60a5fa"), fontSize: 13, fontWeight: "700" }}>{tc("fluidEditLabel")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {onSet && editing ? (
              <View testID={`fluid-total-editor-${row.key}`} style={{ marginTop: 8, gap: 8 }}>
                <VitalStepper value={editing.volumeMl} onChange={volumeMl => setDraft({ key: row.key, volumeMl })}
                  min={0} max={Math.max(2000, Math.ceil(row.countedMl / 500) * 1000)} manualMax={50000} step={10} precision={0} unit="mL" />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {row.manualMl != null ? (
                    <TouchableOpacity testID={`fluid-total-reset-${row.key}`} accessibilityRole="button" onPress={() => { onSet(row, null); setDraft(null) }}
                      style={{ flex: 1, minHeight: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: shade("#334155"), paddingHorizontal: 8 }}>
                      <Text style={{ color: shade("#94a3b8"), fontSize: 13, fontWeight: "700", textAlign: "center" }}>{tc("fluidTotalUseCalculated")}</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity testID={`fluid-total-done-${row.key}`} accessibilityRole="button"
                    onPress={() => {
                      // Unchanged is not a correction: the calculated amount goes on being calculated.
                      if (editing.volumeMl != null && editing.volumeMl !== row.countedMl) onSet(row, editing.volumeMl)
                      setDraft(null)
                    }}
                    style={{ flex: 1, minHeight: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: shade("#1e3a5f"), borderWidth: 1, borderColor: shade("#3b82f6") }}>
                    <Text style={{ color: shade("#93c5fd"), fontSize: 13, fontWeight: "700" }}>{tc("fluidDoneLabel")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
