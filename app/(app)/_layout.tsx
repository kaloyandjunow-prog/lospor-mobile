import { View } from "react-native"
import { Stack } from "expo-router"
import { colors } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import { useAuth } from "@/lib/auth-context"
import { useTabletIdleLogout } from "@/lib/tablet-idle"
import { noteFormTouch } from "@/lib/use-live-section-pull"

export default function AppLayout() {
  usePreferences()
  const { state } = useAuth()
  // Registered tablets only, and only when Status sets an idle time (quick login, 2026-12-11).
  const markActivity = useTabletIdleLogout(state === "authenticated")
  return (
    <View
      style={{ flex: 1 }}
      onTouchStart={() => { markActivity(); noteFormTouch(true) }}
      onTouchEnd={() => noteFormTouch(false)}
      onTouchCancel={() => noteFormTouch(false)}
    >
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: "600" },
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </View>
  )
}
