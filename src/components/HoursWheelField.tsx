import { useState } from "react"
import { Pressable, Text, TouchableOpacity, View } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { WheelColumn } from "@/components/TimeWheel"
import { colors, useShade } from "@/theme/colors"

// Whole and half hours, 0 to 24: the wheel (10.9.2, as the web's since 10.9.0) instead of a number box.
const HOUR_STEPS = Array.from({ length: 49 }, (_, i) => i / 2)

/**
 * A value as one the wheel shows: the nearest half hour, 0 to 24. A value saved
 * off that grid (2.25 h, from an import) would otherwise open the wheel on its
 * first row and become 0 h.
 */
export function onWheel(hours: number): number {
  if (!Number.isFinite(hours)) return 0
  return Math.min(24, Math.max(0, Math.round(hours * 2) / 2))
}

const hoursText = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1))

/** The hours of one fasting category: a button with the value that opens a sheet with the scrolling wheel. */
export function HoursWheelField({ value, minimum, unit, setLabel, clearLabel, onChange, testID }: {
  value: number | null
  minimum: number
  unit: string
  setLabel: string
  clearLabel: string
  onChange: (hours: number | null) => void
  testID: string
}) {
  const shade = useShade()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(onWheel(value ?? minimum))
  const close = () => setOpen(false)
  return (
    <>
      <TouchableOpacity testID={testID} accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={() => { setDraft(onWheel(value ?? minimum)); setOpen(true) }}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 }}>
        <View style={{ minWidth: 92, minHeight: 48, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, borderCurve: "continuous", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
          <Text style={{ color: value == null ? colors.textMuted : colors.textPrimary, fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{value == null ? hoursText(minimum) : hoursText(value)}</Text>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 13, flexShrink: 1 }}>{unit}</Text>
      </TouchableOpacity>
      {open ? (
        <Modal transparent animationType="fade" visible onRequestClose={close}>
          <Pressable style={{ flex: 1, backgroundColor: shade("#000000") + "88", justifyContent: "flex-end" }} onPress={close}>
            <Pressable style={{ backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 }} onPress={() => {}}>
              <View style={{ alignItems: "center" }}>
                <WheelColumn values={HOUR_STEPS} value={draft} onChange={setDraft} format={hoursText} label={unit} testID={`${testID}-wheel`} />
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
                <TouchableOpacity accessibilityRole="button" testID={`${testID}-clear`} onPress={() => { onChange(null); close() }}
                  style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: colors.textSecondary, fontWeight: "700", fontSize: 15 }}>{clearLabel}</Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" testID={`${testID}-set`} onPress={() => { onChange(draft); close() }}
                  style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: colors.background, fontWeight: "800", fontSize: 15 }}>{setLabel}</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  )
}
