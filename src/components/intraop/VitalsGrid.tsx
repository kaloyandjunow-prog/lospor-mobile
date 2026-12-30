import { memo, useMemo } from "react"
import { Pressable, Text, View } from "react-native"
import { celsiusToFahrenheit, mmHgToKPa } from "@lospor/core/units"
import { cvpToDisplay } from "@lospor/core/monitoring-values"
import { vitalAbbreviations } from "@lospor/core/intraop-summary"
import type { VitalsEntry } from "@/components/IntraopTimetable"
import { useValueCheckPatient } from "@/components/ValueCheck"
import { usePreferences } from "@/lib/preferences-context"
import { valueOf, vitalsGridText, vitalsGridTone, type VitalsGridSign, type VitalsGridTone } from "@/lib/vitals-grid"
import { useShade } from "@/theme/colors"

const FILL: Record<VitalsGridTone, string> = { ok: "#14532d", low: "#1e40af", high: "#92400e", critical: "#991b1b", info: "#1e293b" }

type GridProps = {
  signs: VitalsGridSign[]
  chartRows: number[]
  vitalAt: (col: number) => VitalsEntry | undefined
  due: { from: number; to: number } | null
  x: (col: number) => number
  colW: number
  rowH: number
  /** Opens the vitals of that five minutes upright; absent on a watching screen. */
  onEdit?: (col: number) => void
}

/** One row per sign, one cell per five minutes; a missed reading before now is an outlined gap. */
export const VitalsGrid = memo(function VitalsGrid({ signs, chartRows, vitalAt, due, x, colW, rowH, onEdit }: GridProps) {
  const shade = useShade()
  const { etco2Unit, temperatureUnit, cvpUnit } = usePreferences()
  const { ageDays } = useValueCheckPatient()
  const units = useMemo(() => ({
    etco2: (mmHg: number) => etco2Unit === "kPa" ? Math.round(mmHgToKPa(mmHg) * 10) / 10 : mmHg,
    temp: (celsius: number) => temperatureUnit === "F" ? celsiusToFahrenheit(celsius) : celsius,
    cvp: (mmHg: number) => cvpToDisplay(mmHg, cvpUnit),
  }), [cvpUnit, etco2Unit, temperatureUnit])
  return (
    <View style={{ height: signs.length * rowH }}>
      {chartRows.map(col => {
        const vital = vitalAt(col)
        const isDue = due !== null && col >= due.from && col <= due.to
        if (!vital && !isDue) return null
        return (
          <Pressable accessibilityRole="button" key={col} testID={`vitals-grid-col-${col}`} disabled={!onEdit} onPress={() => onEdit?.(col)}
            style={{ position: "absolute", left: x(col), top: 0, width: colW, height: signs.length * rowH }}>
            {signs.map((sign, row) => {
              const value = valueOf(sign, vital)
              const top = row * rowH + 1
              if (value == null) {
                return isDue ? (
                  <View key={sign} testID={`vitals-grid-gap-${sign}-${col}`}
                    style={{ position: "absolute", left: 1, top, width: colW - 2, height: rowH - 2, borderRadius: 3, borderWidth: 1, borderStyle: "dashed", borderColor: shade("#64748b") }} />
                ) : null
              }
              return (
                <View key={sign} style={{ position: "absolute", left: 1, top, width: colW - 2, height: rowH - 2, borderRadius: 3,
                  // A reading copied from the one before is drawn faded, in italics.
                  opacity: vital?.autoFilled ? 0.55 : 1,
                  alignItems: "center", justifyContent: "center", backgroundColor: shade(FILL[vitalsGridTone(sign, value, ageDays)]) }}>
                  <Text numberOfLines={1} style={{ color: shade("#f1f5f9"), fontSize: 12, lineHeight: rowH - 2, fontWeight: "700", fontStyle: vital?.autoFilled ? "italic" : "normal", fontVariant: ["tabular-nums"] }}>
                    {vitalsGridText(sign, value, units)}
                  </Text>
                </View>
              )
            })}
          </Pressable>
        )
      })}
    </View>
  )
})

/** The names of the rows, in the fixed column on the left; units in English. */
export function VitalsGridLabels({ signs, rowH }: { signs: VitalsGridSign[]; rowH: number }) {
  const shade = useShade()
  const { tc, language, etco2Unit, temperatureUnit, cvpUnit } = usePreferences()
  const a = vitalAbbreviations(language)
  const name: Record<VitalsGridSign, string> = {
    systolic: tc("vsSys"), diastolic: tc("vsDia"), map: tc("vsMap"), heartRate: a.hr, spO2: "SpO₂",
    etco2: `EtCO₂ ${etco2Unit}`, temp: `${a.tempShort} °${temperatureUnit}`, bis: "BIS", tofRatio: "TOF", cvp: `CVP ${cvpUnit}`,
    ibpSystolic: `IBP ${tc("vsSys")}`, ibpDiastolic: `IBP ${tc("vsDia")}`, ibpMap: `IBP ${tc("vsMap")}`,
  }
  return (
    <View style={{ height: signs.length * rowH }}>
      {signs.map(sign => (
        <Text key={sign} numberOfLines={1} style={{ height: rowH, lineHeight: rowH, paddingLeft: 14, color: shade("#94a3b8"), fontSize: 12, fontWeight: "700" }}>
          {name[sign]}
        </Text>
      ))}
    </View>
  )
}
