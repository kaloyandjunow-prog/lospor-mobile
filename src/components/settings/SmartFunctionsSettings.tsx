import { useState } from "react"
import { Text, View } from "react-native"
import { resolveOptionPreferenceLabels } from "@lospor/core/option-contracts"
import { FavouritePicker } from "@/components/SettingsPickers"
import { BooleanSwitch, Card, SettingsRow } from "@/components/ui"
import { notify } from "@/lib/notify"
import { usePreferences } from "@/lib/preferences-context"
import { useOptionLibrary } from "@/lib/use-option-library"
import { colors } from "@/theme/colors"
import { AirwayScreenCard } from "./AirwayScreenCard"
import { AutomationGroupsCard } from "./AutomationGroupsCard"
import { EquipmentScreenCard } from "./EquipmentScreenCard"
import { EventLogScreenCard } from "./EventLogScreenCard"
import { EventsScreenCard } from "./EventsScreenCard"
import { FluidScreenCard } from "./FluidScreenCard"
import { MonitoringScreenCard } from "./MonitoringScreenCard"
import { SectionIntro } from "./SettingsSections"
import { TechniqueScreenCard } from "./TechniqueScreenCard"
import { VascularScreenCard } from "./VascularScreenCard"

/**
 * Smart functions, in the web's order: the smart screens, the section layouts, the vitals questions, the
 * automation groups, vitals autofill, and the favourite drugs and infusions (a server-side shortlist both apps edit).
 */
export function SmartFunctionsSettings() {
  const {
    t, preopLayout, setPreopLayout, postopLayout, setPostopLayout, caseSidebar,
    autoFillVitalsPreferences, setAutoFillVitalsPreferences, vitalEpisodeAutoLog, setVitalEpisodeAutoLog,
    intraopFavouriteDrugs: favouriteDrugs, intraopFavouriteInfusions: favouriteInfusions,
    setIntraopFavouriteDrugs, setIntraopFavouriteInfusions,
  } = usePreferences()
  const { options: drugOptions } = useOptionLibrary("INTRAOP_DRUG")
  const { options: infusionOptions } = useOptionLibrary("INTRAOP_INFUSION")
  const [drugFavOpen, setDrugFavOpen] = useState(false)
  const [infFavOpen, setInfFavOpen] = useState(false)

  const autoFill = autoFillVitalsPreferences.enabled
  const autoFillBP = autoFillVitalsPreferences.includeBloodPressure
  const autoFillBg = autoFillVitalsPreferences.backfillOnReopen
  const favouriteDrugLabels = resolveOptionPreferenceLabels("INTRAOP_DRUG", drugOptions, favouriteDrugs)
  const favouriteInfusionLabels = resolveOptionPreferenceLabels("INTRAOP_INFUSION", infusionOptions, favouriteInfusions)

  const toggle = (value: boolean, onChange: (next: boolean) => void, label: string, testID?: string) => (
    <BooleanSwitch testID={testID} value={value} accessibilityLabel={label} onValueChange={onChange}
      trackColor={{ false: colors.border, true: colors.primarySoft }} thumbColor={value ? colors.primary : colors.textMuted} />
  )
  function setAutoFill(value: boolean) {
    void setAutoFillVitalsPreferences({ enabled: value, includeBloodPressure: value ? autoFillBP : false, backfillOnReopen: value ? autoFillBg : false })
  }
  async function saveFavourites(kind: "drugs" | "infusions", next: string[]) {
    if (kind === "drugs") setDrugFavOpen(false); else setInfFavOpen(false)
    try {
      await (kind === "drugs" ? setIntraopFavouriteDrugs(next) : setIntraopFavouriteInfusions(next))
    } catch {
      notify(t("error"), t(kind === "drugs" ? "favouriteDrugsSaveFailed" : "favouriteInfusionsSaveFailed"))
    }
  }

  return (
    <>
      <SectionIntro text={t("smartFunctionsDesc")} />
      <Card>
        <AirwayScreenCard compact />
        <VascularScreenCard compact />
        <MonitoringScreenCard compact />
        <EquipmentScreenCard compact />
        <TechniqueScreenCard compact />
        <EventsScreenCard compact />
        <FluidScreenCard compact />
        <EventLogScreenCard compact />
        <SettingsRow label={t("preopLayout")} subtitle={preopLayout === "sections" ? t("preopLayoutSections") : t("preopLayoutScroll")}
          onPress={() => setPreopLayout(preopLayout === "sections" ? "scroll" : "sections")} />
        <SettingsRow label={t("postopLayout")} subtitle={postopLayout === "sections" ? t("preopLayoutSections") : t("preopLayoutScroll")}
          onPress={() => setPostopLayout(postopLayout === "sections" ? "scroll" : "sections")} />
        <SettingsRow label={t("caseSidebarLayout")} subtitle={caseSidebar ? t("caseSidebarEnabled") : t("caseSidebarDisabled")}
          rightElement={<Text style={{ color: colors.textMuted, fontSize: 12 }}>{t("webOnly")}</Text>} last />
      </Card>
      <View style={{ height: 12 }} />
      <Card>
        {/* 10.1.0: after a yes to a vitals question, keep logging while out of range. */}
        <SettingsRow label={t("vitalEpisodeAutoLog")} subtitle={t("vitalEpisodeAutoLogSub")}
          rightElement={toggle(vitalEpisodeAutoLog, value => { void setVitalEpisodeAutoLog(value) }, t("vitalEpisodeAutoLog"), "setting-vital-episode-auto-log")} last />
      </Card>
      <View style={{ height: 12 }} />
      <AutomationGroupsCard />
      <View style={{ height: 12 }} />
      <Card>
        <SettingsRow label={t("autoFillVitals")} subtitle={t("autoFillVitalsSub")} last={!autoFill}
          rightElement={toggle(autoFill, setAutoFill, t("autoFillVitals"))} />
        {autoFill ? (
          <>
            <SettingsRow label={t("autoFillBpHr")} subtitle={t("autoFillBpHrSub")}
              rightElement={toggle(autoFillBP, value => { void setAutoFillVitalsPreferences({ includeBloodPressure: value }) }, t("autoFillBpHr"))} />
            <SettingsRow label={t("backgroundAutoFill")} subtitle={t("backgroundAutoFillSub")} last
              rightElement={toggle(autoFillBg, value => { void setAutoFillVitalsPreferences({ backfillOnReopen: value }) }, t("backgroundAutoFill"))} />
          </>
        ) : null}
      </Card>
      <View style={{ height: 12 }} />
      <Card>
        <SettingsRow label={t("favouriteBolusDrugs")} subtitle={favouriteDrugLabels.length ? favouriteDrugLabels.join(", ") : t("chooseFavouriteDrugs")}
          onPress={() => setDrugFavOpen(true)} />
        <SettingsRow label={t("favouriteInfusions")} subtitle={favouriteInfusionLabels.length ? favouriteInfusionLabels.join(", ") : t("chooseFavouriteInfusions")}
          onPress={() => setInfFavOpen(true)} last />
      </Card>
      <FavouritePicker visible={drugFavOpen} title={t("favouriteBolusDrugs")} category="INTRAOP_DRUG" options={drugOptions}
        selected={favouriteDrugs} onClose={() => setDrugFavOpen(false)} onSave={next => saveFavourites("drugs", next)} />
      <FavouritePicker visible={infFavOpen} title={t("favouriteInfusions")} category="INTRAOP_INFUSION" options={infusionOptions}
        selected={favouriteInfusions} onClose={() => setInfFavOpen(false)} onSave={next => saveFavourites("infusions", next)} />
    </>
  )
}
