import { useCallback, useMemo } from "react"
import { agentRuleFor } from "@lospor/core/agent-entry"
import type { PediatricAgentProfileRule } from "@lospor/core/clinical-rules"
import { buildEventLabel, localizedClinicalEventText } from "@/lib/intraop-event-label"
import { displayClinicalCode, localizedOptions } from "@/lib/clinical-display"
import { usePreferences } from "@/lib/preferences-context"
import type { LogEvent } from "@/lib/intraop-log-event"
import { buildTechniqueTree, techniqueDisplayLabel } from "@/lib/intraop-technique"
import { mapAirwayOptions, mapMonitoringOptions, mapPositionOptions, mapPremedicationCategories } from "@/lib/intraop-option-mappers"
import { buildVascTree } from "@/lib/vascular-access-tree"
import { useIntraopOptions } from "@/lib/use-intraop-options"
import { useOptionLibrary } from "@/lib/use-option-library"
import type {
  AdultDoseProfileRule,
  PediatricDrugProfileRule,
  PediatricFluidProfileRule,
  PediatricInfusionProfileRule,
} from "@lospor/core/clinical-rules"
import type { PediatricAgeInput } from "@lospor/core/pediatric"
import type { ActiveClinicalPreset } from "@/lib/hidden-clinical-options"
import { displayedEventName } from "@lospor/core/display"

export function useIntraopOptionSets(
  adultDoseProfiles: readonly AdultDoseProfileRule[] = [],
  pediatricDrugProfiles: readonly PediatricDrugProfileRule[] = [],
  pediatricFluidProfiles: readonly PediatricFluidProfileRule[] = [],
  pediatricInfusionProfiles: readonly PediatricInfusionProfileRule[] = [],
  patientAge: PediatricAgeInput | null = null,
  patientWeightKg: number | null = null,
  activePreset: ActiveClinicalPreset = null,
  prospectiveGuidanceEnabled = false,
  techniques?: readonly string[],
) {
  const { language, tc, bulgarianNames, cvpUnit } = usePreferences()
  const intraopOptions = useIntraopOptions(
    adultDoseProfiles,
    pediatricDrugProfiles,
    pediatricFluidProfiles,
    pediatricInfusionProfiles,
    patientAge,
    patientWeightKg,
    activePreset,
    prospectiveGuidanceEnabled,
    techniques,
  )
  const {
    drugColor,
    drugColors,
    clinicalEventColor,
    CLINICAL_EVENT_CATS,
  } = intraopOptions

  const { options: positionLibOpts } = useOptionLibrary("POSITION")
  const POSITIONS_LIST = useMemo(() => mapPositionOptions(localizedOptions("POSITION", positionLibOpts, language)), [language, positionLibOpts])

  const { options: monitoringLibOpts } = useOptionLibrary("MONITORING")
  const MONITORING_OPTS = useMemo(() => mapMonitoringOptions(localizedOptions("MONITORING", monitoringLibOpts, language)), [language, monitoringLibOpts])

  const { options: techniqueLibOpts } = useOptionLibrary("TECHNIQUE")
  const TECHNIQUE_TREE = useMemo(() => buildTechniqueTree(localizedOptions("TECHNIQUE", techniqueLibOpts, language)), [language, techniqueLibOpts])

  const { options: vascularLibOpts } = useOptionLibrary("VASCULAR_ACCESS")
  const VASC_TREE = useMemo(() => buildVascTree(vascularLibOpts, language), [language, vascularLibOpts])

  const { options: airwayLibOpts } = useOptionLibrary("AIRWAY_MANAGEMENT")
  const AIRWAY_TOOLS = useMemo(() => mapAirwayOptions(localizedOptions("AIRWAY_MANAGEMENT", airwayLibOpts, language), "Instrument"), [airwayLibOpts, language])
  const AIRWAY_DEVICES = useMemo(() => mapAirwayOptions(localizedOptions("AIRWAY_MANAGEMENT", airwayLibOpts, language), "Device"), [airwayLibOpts, language])

  const { options: premedLibOpts } = useOptionLibrary("PREMED_DRUG")
  const PREMED_LIBRARY = useMemo(() => mapPremedicationCategories(premedLibOpts), [premedLibOpts])

  // Auto-filled vitals are copies, not readings: the log says so.
  const autoFilledTag = tc("autoFilledTag")
  // A dose tapped during an arrest and spread across it afterwards: its time is approximate.
  const approximateTimeTag = tc("approximateTimeTag")
  // Events are saved in English and shown in the clinician's language (9.14.2).
  const eventNames = useMemo(() => CLINICAL_EVENT_CATS.flatMap(cat => cat.events), [CLINICAL_EVENT_CATS])
  const writtenByApp = useMemo(() => ({ "Anaesthesia start": tc("evAnaesthesiaStart") }), [tc])
  const eventLabel = useCallback((ev: LogEvent, prevVital?: LogEvent): { text: string; color: string; sub?: string } => {
    // Drugs, infusions, fluids and agents by the names the reader chose (Settings → UI).
    // A drug or infusion in the colour in use, not the one it was saved with (10.0.0).
    const current = !ev.name ? undefined
      : ev.type === "drug" ? drugColors.drug(ev.name)
      : ev.type.startsWith("infusion_") ? drugColors.infusion(ev.name)
      : undefined
    const shown = ev.name ? { ...ev, name: displayedEventName(ev.type, ev.name, language, bulgarianNames), ...(current ? { color: current } : {}) } : ev
    const built = buildEventLabel(shown, prevVital, { drugColor, clinicalEventColor, language, cvpUnit, drugCategoryLabel: category => displayClinicalCode("optionGroup", category, language, { label: category }) })
    const label = ev.type === "clinical_event"
      ? { ...built, text: localizedClinicalEventText(built.text, language, eventNames, writtenByApp) }
      : built
    const tagged = ev.autoFilled ? { ...label, text: `${label.text} · ${autoFilledTag}` } : label
    return ev.timeApproximate ? { ...tagged, text: `${tagged.text} · ≈ ${approximateTimeTag}` } : tagged
  }, [approximateTimeTag, autoFilledTag, bulgarianNames, clinicalEventColor, cvpUnit, drugColor, drugColors, eventNames, language, writtenByApp])

  const techniqueLabel = useCallback((value: string): string =>
    techniqueDisplayLabel(value, TECHNIQUE_TREE, language),
  [TECHNIQUE_TREE, language])

  return {
    ...intraopOptions,
    POSITIONS_LIST,
    MONITORING_OPTS,
    TECHNIQUE_TREE,
    VASC_TREE,
    AIRWAY_TOOLS,
    AIRWAY_DEVICES,
    PREMED_LIBRARY,
    eventLabel,
    techniqueLabel,
  }
}

/** An inhaled agent's range, step and quick buttons from the active ruleset (the catalogue answers when none). */
export function agentRuleLookup(
  snapshot: { adultDoseProfiles?: readonly AdultDoseProfileRule[]; pediatricAgentProfiles?: readonly PediatricAgentProfileRule[] } | null | undefined,
  paediatric: boolean,
) {
  return (agent: string) => agentRuleFor(agent, { adult: snapshot?.adultDoseProfiles ?? [], paediatric: snapshot?.pediatricAgentProfiles ?? [] }, paediatric)
}
