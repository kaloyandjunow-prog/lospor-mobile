import { Text, View } from "react-native"
import type { doseConfirmProblem } from "@lospor/core/infusion-entry"
import type { ContextWarning } from "@lospor/core/drug-context-warnings"
import { ContextWarnings } from "@/components/ContextWarnings"
import { FeedbackPressable } from "@/components/intraop/FeedbackPressable"
import { usePreferences } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"

/** The drug sheet's Add button, with what is to be read before it is pressed. */
export function DrugSheetFooter({ warnings, notEntered, notice, blocked, disabled, onConfirm, color, label }: {
  warnings?: ContextWarning[]
  /** The amount typed in the row panel's search was refused. */
  notEntered?: string | null
  notice?: string
  blocked: ReturnType<typeof doseConfirmProblem>
  disabled: boolean
  onConfirm: () => void
  color?: string
  label: string
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  return (
  <View>
    {warnings ? <ContextWarnings warnings={warnings} /> : null}
    {notEntered ? <Text testID="dose-not-entered" accessibilityRole="alert" style={{ color: shade("#fbbf24"), fontSize: 13, lineHeight: 18, fontWeight: "700", marginBottom: 8 }}>{notEntered}</Text> : null}
    {notice ? <Text testID="dose-range-notice" accessibilityRole="alert" style={{ color: shade("#fbbf24"), fontSize: 13, lineHeight: 18, fontWeight: "700", marginBottom: 8 }}>{notice}</Text> : null}
    {blocked ? <Text testID="dose-confirm-blocked" accessibilityRole="alert" style={{ color: shade("#f87171"), fontSize: 12, fontWeight: "600", marginBottom: 8 }}>{tc(blocked === "dose" ? "doseNeedsDose" : blocked === "unit" ? "doseNeedsUnit" : blocked === "strength" ? "infusionNeedsStrength" : "infusionNeedsFormulation")}</Text> : null}
    <FeedbackPressable testID="drug-sheet-confirm" accessibilityState={{ disabled: disabled }} onPress={onConfirm} disabled={disabled}
      style={{ backgroundColor: disabled ? shade("#1e2d40") : color ?? shade("#3b82f6"), borderRadius: 14, padding: 18, alignItems: "center" }}>
      <Text style={{ color: shade("#fff"), fontSize: 16, fontWeight: "700" }}>
        {tc("dsAdd")} {label}
      </Text>
    </FeedbackPressable>
  </View>
  )
}
