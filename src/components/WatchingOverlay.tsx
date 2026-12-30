import { useState } from "react"
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native"
import { colors, withAlpha } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"

export function WatchingOverlay({ onTakeover }: { onTakeover: () => Promise<void> }) {
  const { t } = usePreferences()
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    setLoading(true)
    try { await onTakeover() } finally { setLoading(false); setConfirming(false) }
  }

  return (
    <View style={{
      backgroundColor: withAlpha(colors.warning, "18"),
      borderBottomWidth: 1,
      borderBottomColor: withAlpha(colors.warning, "44"),
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    }}>
      {confirming ? (
        <>
          <Text style={{ color: colors.warning, fontSize: 13, fontWeight: "700", flex: 1 }}>
            {t("confirmTakeOver")}
          </Text>
          {loading
            ? <ActivityIndicator color={colors.warning} />
            : (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity accessibilityRole="button"
                  onPress={() => setConfirming(false)}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
                >
                  <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "700" }}>{t("cancel")}</Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button"
                  onPress={handleConfirm}
                  style={{ borderWidth: 1, borderColor: colors.warning, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: withAlpha(colors.warning, "22") }}
                >
                  <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "900" }}>{t("confirm")}</Text>
                </TouchableOpacity>
              </View>
            )
          }
        </>
      ) : (
        <>
          <Text style={{ color: colors.warning, fontSize: 13, fontWeight: "700", flex: 1 }}>
            ⚠ {t("watchingMode")}
          </Text>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => setConfirming(true)}
            style={{ borderWidth: 1, borderColor: colors.warning, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
          >
            <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "900" }}>{t("takeOver")}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  )
}
