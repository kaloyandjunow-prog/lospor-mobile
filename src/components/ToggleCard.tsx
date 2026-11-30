import { useEffect, useRef, useState, type ReactNode } from "react"
import { Pressable, Text, View } from "react-native"
import { colors, withAlpha } from "@/theme/colors"

/**
 * A yes/no that is the whole card, not a switch beside a label (10.9.2, as the
 * web's ToggleCard since 10.9.0). A press anywhere on it switches it; on, it
 * glows. What it explains is not written under it: the hint shows for a few
 * seconds after a press, so the card stays one line.
 */
export function ToggleCard({ checked, onChange, label, hint, testID, disabled = false, accent = colors.primary }: {
  checked: boolean
  onChange: (next: boolean) => void
  label: ReactNode
  hint?: string
  testID?: string
  disabled?: boolean
  accent?: string
}) {
  const [hintShown, setHintShown] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  return (
    <View>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked, disabled }}
        accessibilityHint={hint}
        testID={testID}
        disabled={disabled}
        onPress={() => {
          onChange(!checked)
          if (hint) {
            setHintShown(true)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => setHintShown(false), 4000)
          }
        }}
        style={{
          minHeight: 44,
          justifyContent: "center",
          borderRadius: 14,
          borderCurve: "continuous",
          borderWidth: 2,
          borderColor: checked ? accent : colors.border,
          backgroundColor: checked ? withAlpha(accent, "1f") : colors.surfaceRaised,
          paddingHorizontal: 16,
          paddingVertical: 12,
          opacity: disabled ? 0.5 : 1,
          boxShadow: checked ? `0 0 14px ${withAlpha(accent, "66")}` : undefined,
        }}
      >
        <Text style={{ color: checked ? colors.textPrimary : colors.textSecondary, fontSize: 14, fontWeight: "800", lineHeight: 19 }}>{label}</Text>
      </Pressable>
      {hint && hintShown ? (
        <Text accessibilityRole="text" testID={testID ? `${testID}-hint` : undefined}
          style={{ marginTop: 6, backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  )
}
