import { Text, View } from "react-native"
import { usePreferences } from "@/lib/preferences-context"
import { colors, withAlpha } from "@/theme/colors"

/**
 * Over the fields of a case that is closed (10.19.2): they can be read, not changed. They used to take a tap, show it
 * as chosen and say "Saving…", though the server refuses every change to a closed case.
 */
export function ClosedCaseNotice() {
  const { tc } = usePreferences()
  return (
    <View testID="closed-case-notice" style={{ borderRadius: 12, borderWidth: 1, borderColor: withAlpha(colors.success, "77"), backgroundColor: withAlpha(colors.success, "12"), paddingHorizontal: 14, paddingVertical: 10, marginTop: 10, marginBottom: 8 }}>
      <Text style={{ color: colors.success, fontSize: 14, fontWeight: "900" }}>{tc("caseEnded")}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{tc("caseClosedReadOnly")}</Text>
    </View>
  )
}
