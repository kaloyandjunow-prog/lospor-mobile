import type { RefObject } from "react"
import { View, Text, TouchableOpacity } from "react-native"
import * as Haptics from "expo-haptics"
import { AIRWAY_HAS_SUBOPTIONS } from "@/lib/airway-ventilation"
import { usePreferences } from "@/lib/preferences-context"
import { TubeSizeCheck } from "@/components/ValueCheck"
import { displayClinicalCode } from "@/lib/clinical-display"
import {
  DLT_SIDES,
  DLT_SIZES,
  DLT_TYPES,
  ENDOBRONCHIAL_SIZES,
  ETT_SIZES,
  LMA_SIZES as CORE_LMA_SIZES,
  airwayDeviceSummary,
} from "@lospor/core/intraop"
import { useShade } from "@/theme/shade"
import { OverflowCueScrollView } from "../OverflowCueScrollView"

type Opt = { code: string; label: string }

// 2 to 10, in 0.5 steps — Oral ETT / Nasal ETT tube size range
const TUBE_SIZES = ETT_SIZES.map(String)
// Real-world LMA sizes — not a continuous half-step scale (no 3.5 or 4.5)
const LMA_SIZES = CORE_LMA_SIZES.map(String)

/**
 * Split out of AirwayTab: the device picker and its five sub-option panels
 * (LMA / Oral ETT / Nasal ETT / Double Lumen Tube / Endobronchial Tube) —
 * self-contained, so the device-clearing and expand/collapse rules it owns
 * moved with it rather than staying behind in the parent.
 */
export function AirwayDevicePanels({
  awDevices, setAwDevices,
  awLmaSize, setAwLmaSize, awOralTubeSize, setAwOralTubeSize, awOralCuffed, setAwOralCuffed,
  awNasalTubeSize, setAwNasalTubeSize, awNasalCuffed, setAwNasalCuffed,
  awDltType, setAwDltType, awDltSide, setAwDltSide, awDltSize, setAwDltSize,
  awEbSize, setAwEbSize,
  awExpandedDevice, setAwExpandedDevice, awExpandedWasComplete,
  airwayDevices, onAirwayInterventionSelected,
}: {
  awDevices: string[]
  setAwDevices: (updater: (prev: string[]) => string[]) => void
  awLmaSize: string | null
  setAwLmaSize: (v: string | null) => void
  awOralTubeSize: string | null
  setAwOralTubeSize: (v: string | null) => void
  awOralCuffed: boolean | null
  setAwOralCuffed: (v: boolean | null) => void
  awNasalTubeSize: string | null
  setAwNasalTubeSize: (v: string | null) => void
  awNasalCuffed: boolean | null
  setAwNasalCuffed: (v: boolean | null) => void
  awDltType: string | null
  setAwDltType: (v: "Carlens" | "Robertshaw" | null) => void
  awDltSide: string | null
  setAwDltSide: (v: "Left" | "Right" | null) => void
  awDltSize: number | null
  setAwDltSize: (v: number | null) => void
  awEbSize: number | null
  setAwEbSize: (v: number | null) => void
  awExpandedDevice: string | null
  setAwExpandedDevice: (v: string | null) => void
  awExpandedWasComplete: RefObject<boolean>
  airwayDevices: Opt[]
  onAirwayInterventionSelected: () => void
}) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  // Composition is core's; the words are this app's. Cuffing now resolves
  // through the shared clinical vocabulary, as web already did -- the two used
  // to be able to print different words for the same tube.
  const deviceName = (code: string) => airwayDevices.find(device => device.code === code)?.label ?? code
  const deviceWords = {
    device: deviceName,
    attribute: (code: string) => displayClinicalCode("clinicalAttribute", code, language),
  }
  const airwayFields = {
    lmaSize: awLmaSize, oralTubeSize: awOralTubeSize, oralCuffed: awOralCuffed,
    nasalTubeSize: awNasalTubeSize, nasalCuffed: awNasalCuffed,
    dltType: awDltType, dltSide: awDltSide, dltSize: awDltSize, endobronchialSize: awEbSize,
  }
  const deviceSummary: Record<string, string | null> = Object.fromEntries(
    AIRWAY_HAS_SUBOPTIONS.map(code => [code, airwayDeviceSummary(code, airwayFields, deviceWords)]),
  )
  function clearDeviceFields(code: string) {
    switch (code) {
      case "LMA": setAwLmaSize(null); break
      case "ORAL_ETT": setAwOralTubeSize(null); setAwOralCuffed(null); break
      case "NASAL_ETT": setAwNasalTubeSize(null); setAwNasalCuffed(null); break
      case "DOUBLE_LUMEN_TUBE": setAwDltType(null); setAwDltSide(null); setAwDltSize(null); break
      case "ENDOBRONCHIAL_TUBE": setAwEbSize(null); break
    }
  }

  // Reopening an already-added device is a re-edit: clear its sub-fields so the
  // panel opens with everything deselected and the user re-picks from scratch,
  // exactly like first-time entry (the normal incomplete→complete→auto-collapse
  // flow then runs again). Previously we kept the old values and set a
  // "wasComplete" flag to suppress the auto-collapse — but that flag was never
  // reset, so after a re-edit the panel could never collapse again and the
  // device was effectively impossible to edit.
  function expandDevice(code: string) {
    if (!awDevices.includes(code)) onAirwayInterventionSelected()
    if (awDevices.includes(code)) clearDeviceFields(code)
    awExpandedWasComplete.current = false
    setAwExpandedDevice(code)
  }

  // A confirmed device does not toggle off on tap (a tap re-opens it for editing): the ✕ beside it removes it,
  // as on the web. Nothing needs a long press.
  function removeDevice(code: string) {
    setAwDevices(prev => prev.filter(d => d !== code))
    if (awExpandedDevice === code) setAwExpandedDevice(null)
    clearDeviceFields(code)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {})
  }

  return (
    <>
      <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1.2,
        textTransform:"uppercase", marginBottom:10 }}>{tc("awDeviceUsed")}</Text>
      <View style={{ flexDirection:"row", flexWrap:"wrap", gap:8, marginBottom:12 }}>
        {airwayDevices.map(dev => {
          const hasSub = AIRWAY_HAS_SUBOPTIONS.includes(dev.code)
          if (!hasSub) {
            const sel = awDevices.includes(dev.code)
            return (
              <TouchableOpacity accessibilityRole="button" key={dev.code} onPress={() => {
                if (!sel) onAirwayInterventionSelected()
                setAwDevices(prev => sel ? prev.filter(x => x !== dev.code) : [...prev, dev.code])
              }} style={{ paddingHorizontal:14, paddingVertical:10, minHeight:44, justifyContent:"center", borderRadius:12,
                backgroundColor: sel ? shade("#1e3a5f") : shade("#111111"),
                borderWidth:1, borderColor: sel ? shade("#3b82f6") : shade("#1e2d40") }}>
                <Text style={{ color: sel ? shade("#93c5fd") : shade("#64748b"), fontSize:12, fontWeight:"700" }}>{dev.label}</Text>
              </TouchableOpacity>
            )
          }
          const confirmed = awDevices.includes(dev.code)
          const summary = confirmed ? deviceSummary[dev.code] : null
          const isExpanded = awExpandedDevice === dev.code
          const inProgress = !confirmed && isExpanded
          const btnLabel = summary && !isExpanded ? summary : (inProgress ? `${dev.label}…` : dev.label)
          return (
            <View key={dev.code} style={{ flexDirection:"row", alignItems:"stretch" }}>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => isExpanded ? setAwExpandedDevice(null) : expandDevice(dev.code)}
              style={{ paddingHorizontal:14, paddingVertical:10, minHeight:44, justifyContent:"center", borderRadius:12,
                ...(confirmed ? { borderTopRightRadius:0, borderBottomRightRadius:0 } : {}),
                backgroundColor: confirmed ? (summary && !isExpanded ? shade("#1a2e5a") : shade("#1e3a5f")) : (inProgress ? shade("#0d1a2d") : shade("#111111")),
                borderWidth:1, borderStyle: inProgress ? "dashed" : "solid",
                borderColor: confirmed ? shade("#3b82f6") : (inProgress ? shade("#3b82f699") : shade("#1e2d40")) }}>
              <Text style={{ color: confirmed ? shade("#93c5fd") : (inProgress ? shade("#60a5fa") : shade("#64748b")), fontSize:12, fontWeight:"700" }}>{btnLabel}</Text>
            </TouchableOpacity>
            {confirmed && (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${tc("awRemoveDevice")}: ${dev.label}`} testID={`airway-remove-${dev.code}`}
                onPress={() => removeDevice(dev.code)}
                style={{ minWidth:44, minHeight:44, alignItems:"center", justifyContent:"center", borderTopRightRadius:12, borderBottomRightRadius:12,
                  borderWidth:1, borderLeftWidth:0, borderColor:shade("#3b82f6"), backgroundColor:shade("#1e3a5f") }}>
                <Text style={{ color:shade("#93c5fd"), fontSize:16, fontWeight:"800" }}>✕</Text>
              </TouchableOpacity>
            )}
            </View>
          )
        })}
      </View>

      {/* Sub-option panel — LMA */}
      {awExpandedDevice === "LMA" && (
        <View style={{ backgroundColor:shade("#0d1a2d"), borderRadius:12, borderWidth:1,
          borderColor:shade("#1e3a5f"), padding:12, marginBottom:12 }}>
          <Text style={{ color:shade("#93c5fd"), fontSize:12, fontWeight:"700", marginBottom:10 }}>{deviceName("LMA")}</Text>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase",
            letterSpacing:1, marginBottom:6 }}>{tc("awSize")}</Text>
          <OverflowCueScrollView horizontal edgeColor={shade("#0d1a2d")} cueColor={shade("#93c5fd")}>
            <View style={{ flexDirection:"row", gap:6 }}>
              {LMA_SIZES.map(s => (
                <TouchableOpacity accessibilityRole="button" key={s} onPress={() => setAwLmaSize(awLmaSize === s ? null : s)}
                  style={{ paddingHorizontal:14, paddingVertical:8, borderRadius:8,
                    backgroundColor: awLmaSize === s ? shade("#3b82f6") : shade("#1e2d40"),
                    borderWidth:1, borderColor:shade("#3b82f644") }}>
                  <Text style={{ color: awLmaSize === s ? shade("#fff") : shade("#93c5fd"), fontWeight:"700", fontSize:13 }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </OverflowCueScrollView>
        </View>
      )}

      {/* Sub-option panel — Oral ETT */}
      {awExpandedDevice === "ORAL_ETT" && (
        <View style={{ backgroundColor:shade("#0d1a2d"), borderRadius:12, borderWidth:1,
          borderColor:shade("#1e3a5f"), padding:12, marginBottom:12 }}>
          <Text style={{ color:shade("#93c5fd"), fontSize:12, fontWeight:"700", marginBottom:10 }}>{deviceName("ORAL_ETT")}</Text>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase",
            letterSpacing:1, marginBottom:6 }}>{tc("awTubeSizeMmId")}</Text>
          <OverflowCueScrollView horizontal edgeColor={shade("#0d1a2d")} cueColor={shade("#93c5fd")} style={{ marginBottom:10 }}>
            <View style={{ flexDirection:"row", gap:6 }}>
              {TUBE_SIZES.map(s => (
                <TouchableOpacity accessibilityRole="button" key={s} onPress={() => setAwOralTubeSize(awOralTubeSize === s ? null : s)}
                  style={{ paddingHorizontal:14, paddingVertical:8, borderRadius:8,
                    backgroundColor: awOralTubeSize === s ? shade("#3b82f6") : shade("#1e2d40"),
                    borderWidth:1, borderColor:shade("#3b82f644") }}>
                  <Text style={{ color: awOralTubeSize === s ? shade("#fff") : shade("#93c5fd"), fontWeight:"700", fontSize:13 }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </OverflowCueScrollView>
          <TubeSizeCheck device="ORAL_ETT" size={awOralTubeSize} />
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase",
            letterSpacing:1, marginBottom:6 }}>{tc("awCuff")}</Text>
          <View style={{ flexDirection:"row", gap:8 }}>
            {[{ v:true, label:tc("awCuffed") },{ v:false, label:tc("awUncuffed") }].map(opt => (
              <TouchableOpacity accessibilityRole="button" key={String(opt.v)} onPress={() => setAwOralCuffed(awOralCuffed === opt.v ? null : opt.v)}
                style={{ flex:1, paddingVertical:9, borderRadius:8, alignItems:"center",
                  backgroundColor: awOralCuffed === opt.v ? shade("#1e3a5f") : shade("#0a0f1a"),
                  borderWidth:1, borderColor:shade("#2a3a4a") }}>
                <Text style={{ color: awOralCuffed === opt.v ? shade("#93c5fd") : shade("#64748b"),
                  fontWeight:"700", fontSize:12 }}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Sub-option panel — Nasal ETT */}
      {awExpandedDevice === "NASAL_ETT" && (
        <View style={{ backgroundColor:shade("#0d1a2d"), borderRadius:12, borderWidth:1,
          borderColor:shade("#1e3a5f"), padding:12, marginBottom:12 }}>
          <Text style={{ color:shade("#93c5fd"), fontSize:12, fontWeight:"700", marginBottom:10 }}>{deviceName("NASAL_ETT")}</Text>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase",
            letterSpacing:1, marginBottom:6 }}>{tc("awTubeSizeMmId")}</Text>
          <OverflowCueScrollView horizontal edgeColor={shade("#0d1a2d")} cueColor={shade("#93c5fd")} style={{ marginBottom:10 }}>
            <View style={{ flexDirection:"row", gap:6 }}>
              {TUBE_SIZES.map(s => (
                <TouchableOpacity accessibilityRole="button" key={s} onPress={() => setAwNasalTubeSize(awNasalTubeSize === s ? null : s)}
                  style={{ paddingHorizontal:14, paddingVertical:8, borderRadius:8,
                    backgroundColor: awNasalTubeSize === s ? shade("#3b82f6") : shade("#1e2d40"),
                    borderWidth:1, borderColor:shade("#3b82f644") }}>
                  <Text style={{ color: awNasalTubeSize === s ? shade("#fff") : shade("#93c5fd"), fontWeight:"700", fontSize:13 }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </OverflowCueScrollView>
          <TubeSizeCheck device="NASAL_ETT" size={awNasalTubeSize} />
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase",
            letterSpacing:1, marginBottom:6 }}>{tc("awCuff")}</Text>
          <View style={{ flexDirection:"row", gap:8 }}>
            {[{ v:true, label:tc("awCuffed") },{ v:false, label:tc("awUncuffed") }].map(opt => (
              <TouchableOpacity accessibilityRole="button" key={String(opt.v)} onPress={() => setAwNasalCuffed(awNasalCuffed === opt.v ? null : opt.v)}
                style={{ flex:1, paddingVertical:9, borderRadius:8, alignItems:"center",
                  backgroundColor: awNasalCuffed === opt.v ? shade("#1e3a5f") : shade("#0a0f1a"),
                  borderWidth:1, borderColor:shade("#2a3a4a") }}>
                <Text style={{ color: awNasalCuffed === opt.v ? shade("#93c5fd") : shade("#64748b"),
                  fontWeight:"700", fontSize:12 }}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Sub-option panel — Double Lumen Tube */}
      {awExpandedDevice === "DOUBLE_LUMEN_TUBE" && (
        <View style={{ backgroundColor:shade("#0d1a2d"), borderRadius:12, borderWidth:1,
          borderColor:shade("#1e3a5f"), padding:12, marginBottom:12 }}>
          <Text style={{ color:shade("#93c5fd"), fontSize:12, fontWeight:"700", marginBottom:10 }}>{deviceName("DOUBLE_LUMEN_TUBE")}</Text>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase", letterSpacing:1, marginBottom:6 }}>{tc("awDltType")}</Text>
          <View style={{ flexDirection:"row", gap:8, marginBottom:10 }}>
            {DLT_TYPES.map(t => (
              <TouchableOpacity accessibilityRole="button" key={t} onPress={() => setAwDltType(awDltType === t ? null : t)}
                style={{ flex:1, paddingVertical:9, borderRadius:8, alignItems:"center",
                  backgroundColor: awDltType === t ? shade("#1e3a5f") : shade("#0a0f1a"),
                  borderWidth:1, borderColor:shade("#2a3a4a") }}>
                <Text style={{ color: awDltType === t ? shade("#93c5fd") : shade("#64748b"), fontWeight:"700", fontSize:12 }}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase", letterSpacing:1, marginBottom:6 }}>{tc("awDltSide")}</Text>
          <View style={{ flexDirection:"row", gap:8, marginBottom:10 }}>
            {DLT_SIDES.map(s => (
              <TouchableOpacity accessibilityRole="button" key={s} onPress={() => setAwDltSide(awDltSide === s ? null : s)}
                style={{ flex:1, paddingVertical:9, borderRadius:8, alignItems:"center",
                  backgroundColor: awDltSide === s ? shade("#1e3a5f") : shade("#0a0f1a"),
                  borderWidth:1, borderColor:shade("#2a3a4a") }}>
                <Text style={{ color: awDltSide === s ? shade("#93c5fd") : shade("#64748b"), fontWeight:"700", fontSize:13 }}>{displayClinicalCode("clinicalAttribute", s.toLowerCase(), language, { label: s })}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase", letterSpacing:1, marginBottom:6 }}>{tc("awSizeFr")}</Text>
          <OverflowCueScrollView horizontal edgeColor={shade("#0d1a2d")} cueColor={shade("#93c5fd")}>
            <View style={{ flexDirection:"row", gap:6 }}>
              {DLT_SIZES.map(sz => (
                <TouchableOpacity accessibilityRole="button" key={sz} onPress={() => setAwDltSize(awDltSize === sz ? null : sz)}
                  style={{ paddingHorizontal:14, paddingVertical:8, borderRadius:8,
                    backgroundColor: awDltSize === sz ? shade("#3b82f6") : shade("#1e2d40"),
                    borderWidth:1, borderColor:shade("#3b82f644") }}>
                  <Text style={{ color: awDltSize === sz ? shade("#fff") : shade("#93c5fd"), fontWeight:"700", fontSize:13 }}>{sz}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </OverflowCueScrollView>
        </View>
      )}

      {/* Sub-option panel — Endobronchial Tube */}
      {awExpandedDevice === "ENDOBRONCHIAL_TUBE" && (
        <View style={{ backgroundColor:shade("#0d1a2d"), borderRadius:12, borderWidth:1,
          borderColor:shade("#1e3a5f"), padding:12, marginBottom:12 }}>
          <Text style={{ color:shade("#93c5fd"), fontSize:12, fontWeight:"700", marginBottom:10 }}>{deviceName("ENDOBRONCHIAL_TUBE")}</Text>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase", letterSpacing:1, marginBottom:6 }}>{tc("awSizeMmId")}</Text>
          <OverflowCueScrollView horizontal edgeColor={shade("#0d1a2d")} cueColor={shade("#93c5fd")}>
            <View style={{ flexDirection:"row", gap:6 }}>
              {ENDOBRONCHIAL_SIZES.map(sz => (
                <TouchableOpacity accessibilityRole="button" key={sz} onPress={() => setAwEbSize(awEbSize === sz ? null : sz)}
                  style={{ paddingHorizontal:14, paddingVertical:8, borderRadius:8,
                    backgroundColor: awEbSize === sz ? shade("#3b82f6") : shade("#1e2d40"),
                    borderWidth:1, borderColor:shade("#3b82f644") }}>
                  <Text style={{ color: awEbSize === sz ? shade("#fff") : shade("#93c5fd"), fontWeight:"700", fontSize:13 }}>{sz}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </OverflowCueScrollView>
        </View>
      )}
    </>
  )
}
