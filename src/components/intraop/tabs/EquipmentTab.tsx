import { View, Text } from "react-native"
import { recordAge } from "@lospor/core/record-facts"
import { calcEquipment } from "@/lib/equipment-calculator"
import { getMedicationWarnings } from "@/lib/risk-derivation"
import { allergyRecords, uncheckedAllergies } from "@lospor/core/allergy-drug-check"
import { translateEquipment } from "@/i18n/equipment-strings"
import { usePreferences } from "@/lib/preferences-context"
import {
  pediatricAgeFromPreop,
  type IntraopPreopSummary,
} from "@/lib/intraop-preop-summary"
import { useShade } from "@/theme/shade"
import { PediatricIntraopReference } from "@/components/intraop/PediatricIntraopReference"
import { IntraopFastingCard } from "@/components/intraop/IntraopFastingCard"
import { BroselowChip } from "@/components/intraop/BroselowChip"
import { EquipmentSmart } from "@/components/intraop/EquipmentSmart"
import type { EquipmentFlagState } from "@lospor/core/equipment-smart"
import type { AirwayDeviceEntry } from "@lospor/core/airway-device-entries"
import type { EquipmentAirwayPanel } from "@/components/intraop/EquipmentSmart"
import { broselowZone } from "@lospor/core/broselow"
import { useIntraopHeaderScroll } from "../IntraopHeaderCollapse"
import { OverflowCueScrollView } from "../OverflowCueScrollView"

export function EquipmentTab({
  preop, surgeryStart, caseTimezone, smart,
}: {
  preop: IntraopPreopSummary | null
  /** The stored start of surgery, for the nil-by-mouth clock times. */
  surgeryStart?: Date | null
  caseTimezone?: string | null
  /** Smart selection (10.2.0): recorded clinical state plus a persisted preparation reference. */
  smart?: {
    flags: EquipmentFlagState
    airwayEntries: readonly AirwayDeviceEntry[]
    prepared: Readonly<Record<string, boolean>>
    onFlag: (field: "urinaryCatheter" | "stomachTube") => void
    onPreparedChange: (key: string, value: boolean) => void
    onUseAirway: (device: "ORAL_ETT" | "LMA") => boolean
    airway?: EquipmentAirwayPanel
  }
}) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const { onScroll, scrollEventThrottle } = useIntraopHeaderScroll()
  const pediatricMode = preop?.clinicalMode === "PEDIATRIC"
  const pediatricAge = pediatricAgeFromPreop(preop)
  const preopAge = recordAge(preop ? { ageYears: preop.age, ageValue: preop.ageValue, ageUnit: preop.ageUnit } : null, language)
  const hasPreop = !!preop && (
    pediatricMode
      ? pediatricAge != null || preop.weight != null || preop.height != null
      : preop.age != null || preop.weight != null || preop.height != null
  )
  const rawCats = hasPreop && preop ? calcEquipment({
    clinicalMode: preop.clinicalMode,
    age: pediatricAge,
    ageYears: pediatricMode ? null : preop.age,
    weightKg: preop.weight,
    heightCm: preop.height,
    sex: preop.sex,
    airway: {
      mallampati: preop.mallampati,
      neckMobility: preop.neckMobility,
      mouthOpeningCm: preop.mouthOpeningCm,
      cormackLehane: preop.cormackLehane,
    },
  }) : []
  const cats = translateEquipment(rawCats, language)
  const broselow = preop ? broselowZone({ clinicalMode: preop.clinicalMode, heightCm: preop.height, weightKg: preop.weight }) : null
  const medicationWarnings = getMedicationWarnings(preop?.currentMedications ?? [])
  // The recorded allergies in view while drugs are given, and any the drug
  // check cannot read named as such, so silence is not taken for a pass (1.5.0).
  const allergies = allergyRecords(preop)
  const unchecked = uncheckedAllergies(allergies)
  return (
    <OverflowCueScrollView style={{ flex:1 }} scrollViewStyle={{ flex:1 }} contentContainerStyle={{ padding:16, paddingBottom:40 }} onScroll={onScroll} scrollEventThrottle={scrollEventThrottle}>
      {allergies.length > 0 && (
        <View style={{ backgroundColor:shade("#1e1010"), borderRadius:14, borderWidth:1, borderColor:shade("#7f1d1d"),
          padding:14, marginBottom:16, gap:4 }}>
          <Text style={{ color:shade("#f87171"), fontSize:13, fontWeight:"900" }}>
            ⚠ {tc("allergiesTitle")}: {allergies.map(allergy => allergy.label).join(", ")}
          </Text>
          {unchecked.length > 0 && (
            <Text style={{ color:shade("#fb923c"), fontSize:12, fontWeight:"700" }}>
              {tc("allergiesUnchecked")} {unchecked.join(", ")}
            </Text>
          )}
        </View>
      )}
      {medicationWarnings.length > 0 && (
        <View style={{ backgroundColor:shade("#2a1410"), borderRadius:14, borderWidth:1, borderColor:shade("#7c2d12"),
          padding:14, marginBottom:16, gap:4 }}>
          {medicationWarnings.map(w => (
            <Text key={w.key} style={{ color:shade("#fb923c"), fontSize:13, fontWeight:"700" }}>⚠ {language === "bg" ? w.labelBg : w.label}</Text>
          ))}
        </View>
      )}
      {!hasPreop ? (
        <View style={{ backgroundColor:shade("#111111"), borderRadius:14, borderWidth:1, borderColor:shade("#1e2d40"),
          padding:20, alignItems:"center" }}>
          <Text style={{ color:shade("#64748b"), fontSize:13, textAlign:"center", lineHeight:20 }}>
            — {tc("equipmentNeedsPreop")} —
          </Text>
        </View>
      ) : (
        <>
          {/* Patient summary */}
          <View style={{ backgroundColor:shade("#111111"), borderRadius:14, borderWidth:1, borderColor:shade("#1e2d40"),
            padding:14, marginBottom:16, flexDirection:"row", gap:16, flexWrap:"wrap" }}>
            {preopAge && <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("agePlaceholder")} <Text style={{ color:shade("#f8fafc"), fontWeight:"700" }}>{preopAge}</Text></Text>}
            {preop?.weight != null && <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("weightPlaceholder")} <Text style={{ color:shade("#f8fafc"), fontWeight:"700" }}>{preop.weight} kg</Text></Text>}
            {preop?.height != null && <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("heightPlaceholder")} <Text style={{ color:shade("#f8fafc"), fontWeight:"700" }}>{preop.height} cm</Text></Text>}
            {preop?.sex    != null && <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("sexLabel")} <Text style={{ color:shade("#f8fafc"), fontWeight:"700" }}>{preop.sex === "MALE" ? tc("sexMale") : preop.sex === "FEMALE" ? tc("sexFemale") : preop.sex}</Text></Text>}
          </View>

          {broselow ? <BroselowChip result={broselow} /> : null}

          {preop ? <IntraopFastingCard preop={preop} language={language} surgeryStart={surgeryStart} timezone={caseTimezone} /> : null}

          {pediatricMode && preop ? <PediatricIntraopReference preop={preop} language={language} surgeryStart={surgeryStart} timezone={caseTimezone} /> : null}

          {smart ? (
            <EquipmentSmart raw={rawCats} shown={cats} {...smart} />
          ) : cats.map((cat, ci) => (
            <View key={cat.cat} style={{ marginBottom: ci < cats.length - 1 ? 16 : 0 }}>
              <View style={{ flexDirection:"row", alignItems:"center", marginBottom:8, gap:8 }}>
                <View style={{ width:3, height:14, borderRadius:2, backgroundColor: cat.color }} />
                <Text style={{ color: cat.color, fontSize:12, fontWeight:"700", letterSpacing:1.2, textTransform:"uppercase" }}>
                  {cat.cat}
                </Text>
              </View>
              <View style={{ backgroundColor:shade("#111111"), borderRadius:14, borderWidth:1, borderColor:shade("#1e2d40"), padding:14 }}>
                {/* Label and value share one flexible row; the note gets its own
                    full-width line. Previously the value column had no flex bound,
                    so sentence-length values ran off the right edge of the card and
                    squeezed the label until it wrapped into them. */}
                {cat.items.map((item, ii) => (
                  <View key={item.label} style={{
                    paddingVertical:8, gap:3,
                    borderBottomWidth: ii < cat.items.length - 1 ? 1 : 0,
                    borderBottomColor:shade("#1e2d40"),
                  }}>
                    <View style={{ flexDirection:"row", alignItems:"flex-start", gap:12 }}>
                      <Text style={{ color:shade("#64748b"), fontSize:13, flexShrink:1 }}>{item.label}</Text>
                      <Text style={{ color:shade("#f8fafc"), fontSize:13, fontWeight:"700", flex:1, minWidth:0, textAlign:"right" }}>
                        {item.value}
                      </Text>
                    </View>
                    {!!item.note && (
                      <Text style={{ color:shade("#475569"), fontSize:12, lineHeight:15 }}>{item.note}</Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}
        </>
      )}
    </OverflowCueScrollView>
  )
}
