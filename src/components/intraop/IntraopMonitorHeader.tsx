import { View, Text, TouchableOpacity } from "react-native"
import { colors, useShade } from "@/theme/colors"
import { SyncBadge } from "@/components/clinical-ui"
import { fmtElapsed } from "@/lib/intraop-format"
import type { VitalsEntry } from "@/components/IntraopTimetable"
import { formatMessage } from "@/i18n/locale"
import { usePreferences } from "@/lib/preferences-context"
import { useIntraopSyncStatus, type IntraopSyncStatusStore } from "@/lib/intraop-sync-status"
import { cvpToDisplay } from "@lospor/core/monitoring-values"

/**
 * The save badge and its retry control, alone in their own component.
 *
 * This is the only thing on the screen that changes when a save moves, so it
 * is the only thing that subscribes. Reading the status in the header instead
 * would re-render the header -- and therefore the technique line, the clock
 * and the tab rail beneath it -- twice for every autosave.
 */
function IntraopSyncRow({
  store,
  onRetrySync,
}: {
  store: IntraopSyncStatusStore
  onRetrySync: () => void
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  const { syncState, pendingCount, lastSavedAt } = useIntraopSyncStatus(store)
  return (
    <View style={{ marginTop:10, flexDirection:"row", alignItems:"center", justifyContent:"space-between", gap:10 }}>
      <SyncBadge
        state={syncState}
        detail={
          syncState === "failed" ? tc("caseSaveFailed")
          : pendingCount > 0 ? formatMessage(tc("mhUnsyncedCount"), { count: pendingCount })
          : syncState === "saved" && lastSavedAt ? formatMessage(tc("mhSavedAt"), { time: lastSavedAt })
          : undefined
        }
      />
      {/* Always mounted, hidden when there is nothing to retry.
          Mounting it only while a save was outstanding made this header grow
          and shrink on every autosave, which moved the tab bar and every
          control below it a few times a minute -- and the thing under a thumb
          at 2am moved with them. `opacity` and `pointerEvents` change; the
          height does not. */}
      <TouchableOpacity accessibilityRole="button"
        onPress={onRetrySync}
        accessible={pendingCount > 0}
        importantForAccessibility={pendingCount > 0 ? "yes" : "no-hide-descendants"}
        // disabled rather than pointerEvents: TouchableOpacity has no
        // pointerEvents prop, and a hidden control must not be pressable.
        disabled={pendingCount === 0}
        style={{ paddingHorizontal:10, paddingVertical:6, minHeight:44, justifyContent:"center", borderRadius:10,
          borderWidth:1, borderColor:colors.warning, backgroundColor:shade("#2a210f"),
          opacity: pendingCount > 0 ? 1 : 0 }}>
        <Text style={{ color:colors.warning, fontSize:12, fontWeight:"800" }}>{tc("mhRetrySync")}</Text>
      </TouchableOpacity>
    </View>
  )
}

// Top "monitor" header for the intraop screen: technique/procedure/diagnosis,
// the running clock + start controls, sync state, and last vitals.
// Presentational — markup moved verbatim from cases/intraop/[id].tsx.
export function IntraopMonitorHeader({
  techniquesLabel, procedure, diagnosis, theatre, timeStr, started, elapsedMs,
  onStartNow, onStartAt, syncStatusStore, onRetrySync, lastVitals,
}: {
  techniquesLabel: string
  procedure: string
  diagnosis?: string | null
  /** The operating theatre (10.0.0), when the case has one. */
  theatre?: string | null
  timeStr: string
  started: boolean
  elapsedMs: number
  onStartNow: () => void
  onStartAt: () => void
  syncStatusStore: IntraopSyncStatusStore
  onRetrySync: () => void
  lastVitals?: VitalsEntry | null
}) {
  const shade = useShade()
  const { tc, cvpUnit, language } = usePreferences()
  return (
    <View style={{ backgroundColor: colors.surface, paddingTop:10, paddingBottom:10,
      paddingHorizontal:16, borderBottomWidth:1, borderBottomColor: colors.border }}>
      <View style={{ flexDirection:"row", justifyContent:"space-between", alignItems:"flex-start" }}>
        <View style={{ flex:1, marginRight:12 }}>
          <Text style={{ color:colors.primary, fontSize:12, fontWeight:"700", letterSpacing:1.2, textTransform:"uppercase" }} numberOfLines={1}>
            {techniquesLabel}
            {theatre ? <Text testID="intraop-theatre" style={{ color:colors.textSecondary, letterSpacing:0.4, textTransform:"none" }}>{"  ·  "}{theatre}</Text> : null}
          </Text>
          <Text style={{ color:colors.textPrimary, fontSize:16, fontWeight:"700", marginTop:3 }} numberOfLines={1}>
            {procedure}
          </Text>
          {!!diagnosis && (
            <Text style={{ color:colors.textSecondary, fontSize:12, marginTop:2 }} numberOfLines={1}>
              {diagnosis}
            </Text>
          )}
        </View>
        <View style={{ alignItems:"flex-end", gap:4 }}>
          <Text style={{ color:colors.textPrimary, fontSize:30, fontWeight:"200", letterSpacing:1,
            fontVariant:["tabular-nums"] }}>{timeStr}</Text>
          {!started ? (
            <View style={{ flexDirection:"row", gap:6 }}>
              <TouchableOpacity accessibilityRole="button"
                onPress={onStartNow}
                style={{ borderRadius:10, paddingHorizontal:12, paddingVertical:5,
                  backgroundColor:shade("#1a1005"), borderWidth:1, borderColor:shade("#f97316aa") }}
              >
                <Text style={{ color:shade("#fb923c"), fontSize:12, fontWeight:"900" }}>{tc("mhStartNow")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button"
                onPress={onStartAt}
                style={{ borderRadius:10, paddingHorizontal:12, paddingVertical:5,
                  backgroundColor:shade("#0f172a"), borderWidth:1, borderColor:shade("#6366f1aa") }}
              >
                <Text style={{ color:shade("#a5b4fc"), fontSize:12, fontWeight:"900" }}>{tc("mhStartAt")}</Text>
              </TouchableOpacity>
            </View>
          ) : elapsedMs > 60_000 ? (
            <Text style={{ color:colors.textMuted, fontSize:12 }}>+ {fmtElapsed(elapsedMs, language)}</Text>
          ) : null}
        </View>
      </View>
      <IntraopSyncRow store={syncStatusStore} onRetrySync={onRetrySync} />
      {lastVitals && (
        <View style={{ flexDirection:"row", flexWrap:"wrap", gap:18, marginTop:10 }}>
          {lastVitals.systolic != null && lastVitals.diastolic != null && (
            <Text style={{ color:shade("#ef4444"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              {lastVitals.ibpSystolic != null ? `${tc("mhNibp")} ` : ""}{lastVitals.systolic}/{lastVitals.diastolic}
            </Text>
          )}
          {lastVitals.ibpSystolic != null && lastVitals.ibpDiastolic != null && (
            <Text style={{ color:shade("#f97316"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              {tc("mhIbp")} {lastVitals.ibpSystolic}/{lastVitals.ibpDiastolic}{lastVitals.ibpMap != null ? ` (${lastVitals.ibpMap})` : ""}
            </Text>
          )}
          {lastVitals.heartRate != null && (
            <Text style={{ color:shade("#22c55e"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              ♥ {lastVitals.heartRate}
            </Text>
          )}
          {lastVitals.spO2 != null && (
            <Text style={{ color:shade("#06b6d4"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              SpO₂ {lastVitals.spO2}%
            </Text>
          )}
          {lastVitals.etco2 != null && (
            <Text style={{ color:shade("#f59e0b"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              CO₂ {lastVitals.etco2}
            </Text>
          )}
          {lastVitals.bis != null && (
            <Text style={{ color:shade("#e879f9"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              BIS {lastVitals.bis}
            </Text>
          )}
          {lastVitals.tofRatio != null && (
            <Text style={{ color:shade("#fb923c"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              TOF {lastVitals.tofRatio}
            </Text>
          )}
          {lastVitals.cvp != null && (
            <Text style={{ color:shade("#38bdf8"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
              CVP {cvpToDisplay(lastVitals.cvp, cvpUnit)} {cvpUnit === "cmH2O" ? "cmH₂O" : "mmHg"}
            </Text>
          )}
        </View>
      )}
    </View>
  )
}
