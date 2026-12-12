import { Text, TouchableOpacity, View } from "react-native"
import { colors } from "@/theme/colors"

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"] as const

/**
 * A PIN pad for quick login (2026-12-11): large keys a tired hand hits first time, dots instead of digits, and the
 * PIN sent by itself when the last digit is typed. Its own keys, so the tablet's keyboard never opens.
 */
export function PinPad({ length, value, onChange, onComplete, disabled, deleteLabel }: {
  length: number
  value: string
  onChange: (next: string) => void
  onComplete: (pin: string) => void
  disabled?: boolean
  deleteLabel: string
}) {
  function press(key: string) {
    if (disabled || !key) return
    if (key === "⌫") { onChange(value.slice(0, -1)); return }
    if (value.length >= length) return
    const next = value + key
    onChange(next)
    if (next.length === length) onComplete(next)
  }
  return (
    <View style={{ alignItems: "center" }}>
      <View testID="pin-dots" accessibilityLabel={`${value.length} / ${length}`} style={{ flexDirection: "row", gap: 14, marginBottom: 22 }}>
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            style={{
              width: 16, height: 16, borderRadius: 8, borderWidth: 2,
              borderColor: i < value.length ? colors.primary : colors.border,
              backgroundColor: i < value.length ? colors.primary : "transparent",
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", width: 3 * 84 + 2 * 14, gap: 14 }}>
        {KEYS.map((key, index) => key ? (
          <TouchableOpacity
            key={index}
            testID={key === "⌫" ? "pin-key-delete" : `pin-key-${key}`}
            accessibilityRole="button"
            accessibilityLabel={key === "⌫" ? deleteLabel : key}
            disabled={disabled}
            onPress={() => press(key)}
            style={{
              width: 84, height: 64, borderRadius: 16, alignItems: "center", justifyContent: "center",
              backgroundColor: key === "⌫" ? "transparent" : colors.surface,
              borderWidth: key === "⌫" ? 0 : 1, borderColor: colors.border,
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <Text style={{ color: key === "⌫" ? colors.textSecondary : colors.textPrimary, fontSize: key === "⌫" ? 24 : 26, fontWeight: "800" }}>{key}</Text>
          </TouchableOpacity>
        ) : <View key={index} style={{ width: 84, height: 64 }} />)}
      </View>
    </View>
  )
}
