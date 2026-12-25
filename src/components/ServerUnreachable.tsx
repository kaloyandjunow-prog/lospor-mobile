import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native"
import { useAuth } from "@/lib/auth-context"
import { usePreferences } from "@/lib/preferences-context"
import { colors, useThemeRefresh } from "@/theme/colors"

/**
 * The app was opened while the server did not answer (10.18.0). It used to show the login screen, which asked for a
 * password for a session that was still good. The question is asked again by itself; the button only asks sooner.
 */
export function ServerUnreachable() {
  useThemeRefresh()
  const { retrySession } = useAuth()
  const { t } = usePreferences()
  return (
    <View testID="server-unreachable" style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 24 }}>
        {t("serverUnreachableTitle")}
      </Text>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 22, textAlign: "center", marginTop: 8, maxWidth: 360 }}>
        {t("serverUnreachableBody")}
      </Text>
      <TouchableOpacity
        testID="server-unreachable-retry"
        accessibilityRole="button"
        onPress={retrySession}
        style={{ marginTop: 24, minHeight: 48, justifyContent: "center", paddingHorizontal: 24, borderRadius: 14, borderWidth: 1, borderColor: colors.border }}
      >
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "600" }}>{t("serverUnreachableRetry")}</Text>
      </TouchableOpacity>
    </View>
  )
}
