import { Linking, Text, View } from "react-native"
import Constants from "expo-constants"
import { useRouter, type Href } from "expo-router"
import { useAuth } from "@/lib/auth-context"
import { legalDocumentUrl } from "@/lib/legal-links"
import { notify } from "@/lib/notify"
import { useIntraopLayout } from "@/lib/intraop-layout"
import { usePreferences } from "@/lib/preferences-context"
import { Card, SettingsRow } from "@/components/ui"
import { colors } from "@/theme/colors"
import { BulgarianNamesCard } from "./BulgarianNamesCard"
import { DiagnosticsCard, type DiagState } from "./DiagnosticsCard"
import { EnergyKnobSkinCard } from "./EnergyKnobSkinCard"
import { UiScaleRow } from "./UiScaleRow"
import { useSettingsDangerActions } from "./useSettingsDangerActions"

/** The short line under a section's title, as the web's Settings dialog has. */
export function SectionIntro({ text }: { text: string }) {
  return <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 12 }}>{text}</Text>
}

/** Appearance (the web's: theme, language, the energy knob, size on this device, Bulgarian names; the case screens' layouts). */
export function AppearanceSettings() {
  const { t, language, setLanguage, theme, setTheme, setIntraopLayout: setAccountIntraopLayout, preopLayout, setPreopLayout, postopLayout, setPostopLayout, caseSidebar } = usePreferences()
  const intraopLayout = useIntraopLayout()
  return (
    <>
      <Card>
        <SettingsRow label={t("theme")} subtitle={theme === "light" ? t("lightTheme") : t("darkTheme")}
          onPress={() => setTheme(theme === "light" ? "dark" : "light")} />
        <SettingsRow label={t("language")} subtitle={language === "bg" ? t("bulgarian") : t("english")}
          onPress={() => setLanguage(language === "bg" ? "en" : "bg")} />
        <UiScaleRow />
        {/* 10.13.0: how this device draws the intraop timetable; the classic layout stays; the newer one is the default (10.16). */}
        <SettingsRow label={t("intraopLayout")} subtitle={intraopLayout === "calm" ? t("intraopLayoutCalm") : t("intraopLayoutClassic")}
          onPress={() => { void setAccountIntraopLayout(intraopLayout === "calm" ? "classic" : "calm") }} />
        {/* The preop and postop layouts sit with the intraop one and the web-only case sidebar (were under Smart functions). */}
        <SettingsRow label={t("preopLayout")} subtitle={preopLayout === "sections" ? t("preopLayoutSections") : t("preopLayoutScroll")}
          onPress={() => { void setPreopLayout(preopLayout === "sections" ? "scroll" : "sections") }} />
        <SettingsRow label={t("postopLayout")} subtitle={postopLayout === "sections" ? t("preopLayoutSections") : t("preopLayoutScroll")}
          onPress={() => { void setPostopLayout(postopLayout === "sections" ? "scroll" : "sections") }} />
        <SettingsRow label={t("caseSidebarLayout")} subtitle={caseSidebar ? t("caseSidebarEnabled") : t("caseSidebarDisabled")}
          rightElement={<Text style={{ color: colors.textMuted, fontSize: 12 }}>{t("webOnly")}</Text>} last />
      </Card>
      <View style={{ height: 12 }} />
      <EnergyKnobSkinCard />
      <View style={{ height: 12 }} />
      <BulgarianNamesCard />
    </>
  )
}

/**
 * Units: display only. The database always stores the canonical value (cm/kg/°C/mmHg); these convert what is
 * shown and typed in vitals entry. Drugs, infusions, fluids and labs are not affected.
 */
export function UnitsSettings() {
  const { t, tc, language, heightUnit, setHeightUnit, weightUnit, setWeightUnit, temperatureUnit, setTemperatureUnit, etco2Unit, setEtco2Unit, cvpUnit, setCvpUnit } = usePreferences()
  return (
    <>
      <SectionIntro text={t("settingsCatUnitsDesc")} />
      <Card>
        <SettingsRow label={t("heightLabel")} subtitle={heightUnit === "cm" ? t("centimetres") : t("inches")}
          onPress={() => setHeightUnit(heightUnit === "cm" ? "in" : "cm")} />
        <SettingsRow label={t("weightLabel")} subtitle={weightUnit === "kg" ? t("kilograms") : t("pounds")}
          onPress={() => setWeightUnit(weightUnit === "kg" ? "lb" : "kg")} />
        <SettingsRow label={tc("temperatureLabel")} subtitle={temperatureUnit === "C" ? t("celsius") : t("fahrenheit")}
          onPress={() => setTemperatureUnit(temperatureUnit === "C" ? "F" : "C")} />
        <SettingsRow label="EtCO₂" subtitle={etco2Unit === "mmHg" ? "mmHg" : "kPa"}
          onPress={() => setEtco2Unit(etco2Unit === "mmHg" ? "kPa" : "mmHg")} />
        {/* CVP is stored and exported in mmHg either way: switching re-renders existing cases, it does not alter them. */}
        <SettingsRow label={language === "bg" ? "ЦВН" : "CVP"} subtitle={cvpUnit === "cmH2O" ? "cmH₂O" : "mmHg"}
          onPress={() => setCvpUnit(cvpUnit === "cmH2O" ? "mmHg" : "cmH2O")} last />
      </Card>
    </>
  )
}

/** Clinical defaults: what a new intraoperative case starts with. The web's other two (chart layout, vitals chart) are web-only. */
export function ClinicalDefaultsSettings() {
  const { t, defaultMonitoring, setDefaultMonitoring } = usePreferences()
  return (
    <>
      <SectionIntro text={t("settingsCatClinicalDesc")} />
      <Card>
        <SettingsRow
          label={t("defaultMonitoring")}
          subtitle={defaultMonitoring === "advanced" ? t("defaultMonitoringAdvanced") : t("defaultMonitoringStandard")}
          onPress={() => { void setDefaultMonitoring(defaultMonitoring === "advanced" ? "standard" : "advanced") }}
          last
        />
      </Card>
    </>
  )
}

/** Privacy & data: the legal documents, this device's clinical copy, and deleting the account. */
export function PrivacySettings({ refreshDiagnostics }: { refreshDiagnostics: () => Promise<void> }) {
  const { t, language } = usePreferences()
  const { logout } = useAuth()
  const { clearClinicalCache, handleDeleteAccount } = useSettingsDangerActions({ t: t as never, refreshDiagnostics, logout })
  const open = (doc: "privacy" | "terms") => void Linking.openURL(legalDocumentUrl(doc, language)).catch(() => notify(t("error"), t("legalLinkFailed")))
  return (
    <Card>
      <SettingsRow label={t("privacyPolicy")} onPress={() => open("privacy")} />
      <SettingsRow label={t("terms")} onPress={() => open("terms")} />
      <SettingsRow label={t("clearLocalCache")} subtitle={t("clearLocalCacheSubtitle")} danger onPress={clearClinicalCache} />
      <SettingsRow label={t("deleteAccount")} danger onPress={handleDeleteAccount} last />
    </Card>
  )
}

/** Help & about (the PWA's own): the documentation, a problem report, and the version. */
export function HelpSettings() {
  const { t } = usePreferences()
  const router = useRouter()
  return (
    <Card>
      <SettingsRow label={t("docs")} subtitle={t("docsSubtitle")} onPress={() => router.push("/(app)/help" as Href)} />
      <SettingsRow label={t("reportBug")} subtitle={t("reportBugSubtitle")} onPress={() => router.push("/(app)/support" as Href)} />
      <SettingsRow label={t("about")} subtitle={`LOSPOR v${Constants.expoConfig?.version ?? "?"} — ${t("aboutSubtitle")}`} last />
    </Card>
  )
}

/** Diagnostics (the PWA's own): the connection and saving snapshot, entries the server refused, and the full page. */
export function DiagnosticsSettings({ diag, droppedCount, refreshDiagnostics, retryQueuedSaves }: {
  diag: DiagState
  droppedCount: number
  refreshDiagnostics: () => Promise<void>
  retryQueuedSaves: () => Promise<void>
}) {
  const { t } = usePreferences()
  const router = useRouter()
  return (
    <>
      <Card>
        <SettingsRow label={t("settingsDroppedAndFull")} subtitle={t("diagnosticsSub")} onPress={() => router.push("/(app)/diagnostics" as Href)} />
        <SettingsRow label={droppedCount > 0 ? `${t("droppedEvents")} (${droppedCount})` : t("droppedEvents")} subtitle={t("droppedEventsSubtitle")}
          onPress={() => router.push("/(app)/dropped-events" as Href)} last />
      </Card>
      <View style={{ height: 12 }} />
      <DiagnosticsCard diag={diag} refreshDiagnostics={refreshDiagnostics} retryQueuedSaves={retryQueuedSaves} />
    </>
  )
}
