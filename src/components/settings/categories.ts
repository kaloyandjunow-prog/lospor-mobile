import type { TranslationKey } from "@/lib/preferences-context"

/**
 * The settings sections (10.10), in the web's order (its Settings dialog: profile & account, smart functions,
 * clinical defaults, appearance, units, privacy), then what only the PWA has. Profile & account is the card at the
 * top of the settings screen itself; each of these opens a page of its own.
 */
export type SettingsCategory = "smartFunctions" | "clinicalDefaults" | "appearance" | "units" | "privacy" | "notifications" | "help" | "diagnostics"

export const SETTINGS_CATEGORIES: readonly { id: SettingsCategory; title: TranslationKey; subtitle: TranslationKey }[] = [
  { id: "smartFunctions", title: "smartFunctionsSection", subtitle: "settingsCatSmartSub" },
  { id: "clinicalDefaults", title: "clinicalDefaultsSection", subtitle: "settingsCatClinicalSub" },
  { id: "appearance", title: "appearanceSection", subtitle: "settingsCatAppearanceSub" },
  { id: "units", title: "unitsOfMeasurementSection", subtitle: "settingsCatUnitsSub" },
  { id: "privacy", title: "privacyData", subtitle: "settingsCatPrivacySub" },
  { id: "notifications", title: "notificationsSection", subtitle: "settingsCatNotificationsSub" },
  { id: "help", title: "settingsCatHelp", subtitle: "settingsCatHelpSub" },
  { id: "diagnostics", title: "diagnosticsTitle", subtitle: "diagnosticsSub" },
]
