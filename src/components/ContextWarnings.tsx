import { Text, View } from "react-native"
import type { ContextWarning } from "@lospor/core/drug-context-warnings"
import { usePreferences } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"

/** Warnings that need the patient and not only the drug (10.18.0): read, never answered, and nothing is blocked. */
export function ContextWarnings({ warnings }: { warnings: readonly ContextWarning[] }) {
  const shade = useShade()
  const { language } = usePreferences()
  if (warnings.length === 0) return null
  return (
    <View style={{ gap: 6, marginBottom: 10 }}>
      {warnings.map(warning => (
        <Text key={warning.key} testID={`context-warning-${warning.key}`} accessibilityRole="alert"
          style={{ color: shade("#fde68a"), backgroundColor: shade("#3b2f12"), borderRadius: 10, padding: 10, fontSize: 13, lineHeight: 18, fontWeight: "700" }}>
          ⚠ {language === "bg" ? warning.labelBg : warning.label}
        </Text>
      ))}
    </View>
  )
}
