import { View } from "react-native"
import { Stack } from "expo-router"
import { AppHeader } from "@/components/AppHeader"
import { OverflowCueScrollView } from "@/components/intraop/OverflowCueScrollView"
import { usePreferences } from "@/lib/preferences-context"
import { useBackLayer } from "@/lib/back-layers"
import { colors, useThemeRefresh } from "@/theme/colors"
import { SETTINGS_CATEGORIES, type SettingsCategory } from "./categories"
export type { SettingsCategory } from "./categories"
import type { DiagState } from "./DiagnosticsCard"
import { NotificationsCard } from "./NotificationsCard"
import { SmartFunctionsSettings } from "./SmartFunctionsSettings"
import {
  AppearanceSettings, ClinicalDefaultsSettings, DiagnosticsSettings, HelpSettings, PrivacySettings, UnitsSettings,
} from "./SettingsSections"

/** One settings section on its own page (10.10), opened from the list on the settings screen; Back returns to it. */
export function SettingsCategoryView({ category, diag, droppedCount, refreshDiagnostics, retryQueuedSaves, onBack }: {
  category: SettingsCategory
  diag: DiagState
  droppedCount: number
  refreshDiagnostics: () => Promise<void>
  retryQueuedSaves: () => Promise<void>
  onBack: () => void
}) {
  useThemeRefresh()
  const { t } = usePreferences()
  // Back from a category returns to the main menu, not to the previous screen (10.13.0).
  useBackLayer(true, onBack)
  const title = SETTINGS_CATEGORIES.find(item => item.id === category)?.title ?? "settings"

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }} testID={`settings-page-${category}`}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader eyebrow={t("settings")} title={t(title)} showNewCase={false} onBack={onBack} />
      <OverflowCueScrollView
        style={{ flex: 1 }}
        scrollViewStyle={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60, paddingTop: 16 }}
      >
        {category === "smartFunctions" ? <SmartFunctionsSettings /> : null}
        {category === "clinicalDefaults" ? <ClinicalDefaultsSettings /> : null}
        {category === "appearance" ? <AppearanceSettings /> : null}
        {category === "units" ? <UnitsSettings /> : null}
        {category === "privacy" ? <PrivacySettings refreshDiagnostics={refreshDiagnostics} /> : null}
        {category === "notifications" ? <NotificationsCard /> : null}
        {category === "help" ? <HelpSettings /> : null}
        {category === "diagnostics" ? (
          <DiagnosticsSettings diag={diag} droppedCount={droppedCount} refreshDiagnostics={refreshDiagnostics} retryQueuedSaves={retryQueuedSaves} />
        ) : null}
      </OverflowCueScrollView>
    </View>
  )
}
