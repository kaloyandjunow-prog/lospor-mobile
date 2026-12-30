import { useEffect, useState, useSyncExternalStore } from "react"
import { Platform, Pressable, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import type { IntraopLabDraw } from "@lospor/core/labs"
import { useShade } from "@/theme/colors"
import { usePreferences, type ClinicalStringKey } from "@/lib/preferences-context"
import { jetSheet } from "@/lib/jet-sheet"
import { formatDateHHMM, timeAtCol } from "@/lib/intraop-projection"
import { calmAddActions, type CalmAddAction, type CalmPhase } from "@/lib/intraop-calm"
import type { LogEvent } from "@/lib/intraop-log-event"
import type { RowSummary, RunningItem } from "@/lib/intraop-running"
import { quickPick } from "@/lib/intraop-quick-pick"
import { fluidStatusFocus } from "@/lib/fluid-status-focus"
import { defibrillationSheet } from "@/lib/defibrillation-knob"
import { CalmMasterSearch, quickPickOf, type MasterRow } from "./CalmMasterSearch"
import { LabDrawDetail } from "./LabDrawCell"
import { RowStopped, StoppedMark } from "./TimetableRowParts"
import { TimetableRowEntries, isRowEntry } from "./TimetableRowEntries"

const ADD_COLOR: Record<CalmAddAction, string> = {
  vital: "#22c55e", drug: "#3b82f6", infusion: "#a855f7", fluid: "#06b6d4", agent: "#f59e0b",
  gas: "#818cf8", jet: "#5eead4", lab: "#14b8a6", event: "#6366f1",
}
const ADD_LABEL: Record<Exclude<CalmAddAction, "gas">, ClinicalStringKey> = {
  vital: "trRowVitals", drug: "trRowDrug", infusion: "trRowInfusion", fluid: "trRowFluid", agent: "trRowAgent",
  jet: "jetRow", lab: "trRowLabs", event: "trRowEvent",
}
const PHASE_LABEL: Record<CalmPhase, ClinicalStringKey> = {
  pre: "calmPhasePre", induction: "calmPhaseInduction", maintenance: "calmPhaseMaintenance", emergence: "calmPhaseEmergence",
}

/**
 * An opened row of the new layout (10.13.0): a panel from below, so the table stays where it was. The row's
 * reading, what was charted in it, what ran and what had stopped, then the four add buttons and the rest
 * under "More". Every line opens the same menu as in the classic row; any choice closes the panel first.
 */
export function CalmRowPanel({
  col, chartStart, phase, summary, hasVital, rowEvents, running, labDraws, stopped, gasRunning, labelOf,
  onClose, onQuickAdd, onOpenRunning, onOpenEvent, onOpenStopped, onOpenLabs,
}: {
  col: number
  chartStart: Date
  phase: CalmPhase
  summary: RowSummary
  hasVital: boolean
  rowEvents: LogEvent[]
  running: RunningItem[]
  labDraws?: IntraopLabDraw[]
  stopped?: Array<{ id: string; label: string; color: string; at: string }>
  gasRunning: boolean
  labelOf: (event: LogEvent) => string
  onClose: () => void
  /** Absent on a watching screen, which adds nothing. */
  onQuickAdd?: (col: number, action: CalmAddAction) => void
  onOpenRunning?: (item: RunningItem, col: number) => void
  onOpenEvent?: (event: LogEvent) => void
  onOpenStopped?: (id: string, col: number, title?: string) => void
  onOpenLabs?: (takenAt: string) => void
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  const jetOn = useSyncExternalStore(jetSheet.subscribe, jetSheet.enabled, jetSheet.enabled)
  const [more, setMore] = useState(false)
  const [query, setQuery] = useState("")
  // A pick left by a panel closed before its sheet took it is not carried to another row.
  useEffect(() => { quickPick.clear() }, [])
  const { width: screenWidth } = useWindowDimensions()
  const panelWidth = Math.min(screenWidth, 430)
  const panelLeft = Platform.OS === "web" && panelWidth < screenWidth ? (screenWidth - panelWidth) / 2 : 0
  const start = timeAtCol(chartStart, col)
  const end = timeAtCol(chartStart, col + 1)
  const { main, more: rest } = calmAddActions(jetOn)
  // Whatever is chosen here opens its own sheet or menu: the panel steps aside first.
  const then = <A extends unknown[]>(run: ((...args: A) => void) | undefined) => run ? (...args: A) => { onClose(); run(...args) } : undefined
  const restNames = rest.map(action => action === "gas" ? "FGF" : tc(ADD_LABEL[action])).join(", ")
  const reading = summary.criticalParts.length > 0 ? summary.criticalParts.join("  ") : summary.normalParts.join("  ")

  // A search result opens its own sheet at this row, with the item chosen there (see intraop-quick-pick).
  const pickHit = (row: MasterRow) => {
    if (!onQuickAdd) return
    onClose()
    const pick = quickPickOf(row)
    if (pick) quickPick.set(pick)
    const action = pick?.kind ?? row.hit.action
    // A shock has no add button: its sheet opens at the row's time, as from the event sheet.
    if (action === "shock") defibrillationSheet.open(start.toISOString())
    // The case's totals, not entries of this row: their numbers are on the Fluids tab.
    else if (action === "urine" || action === "blood") fluidStatusFocus.ask(action)
    else if (action) onQuickAdd(col, action)
  }

  const addButton = (action: CalmAddAction) => (
    <TouchableOpacity accessibilityRole="button"
      key={action}
      testID={`timetable-quick-add-${action}`}
      onPress={() => { onClose(); onQuickAdd?.(col, action) }}
      style={{
        flexBasis: "47%", flexGrow: 1, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12,
        borderRadius: 10, backgroundColor: shade("#171D22"), borderWidth: 1, borderColor: shade("#2A343B"),
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: shade(ADD_COLOR[action]) }} />
      <Text style={{ color: shade("#e2e8f0"), fontSize: 14, fontWeight: "700", flexShrink: 1 }}>
        {action === "gas" ? (gasRunning ? tc("trRowGasActive") : "FGF") : tc(ADD_LABEL[action])}
      </Text>
    </TouchableOpacity>
  )

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable testID="calm-row-backdrop" style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
      <View testID="calm-row-panel" style={{
        position: "absolute", bottom: 0, width: panelWidth, maxHeight: "82%",
        ...(Platform.OS === "web" ? { left: panelLeft } : { alignSelf: "center" }),
        backgroundColor: shade("#0a1220"), borderTopLeftRadius: 20, borderTopRightRadius: 20,
        borderTopWidth: 1, borderColor: shade("#2A343B"),
      }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 6, paddingTop: 10, paddingBottom: 6 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: shade("#fb923c"), fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
              {formatDateHHMM(start)} – {formatDateHHMM(end)}
            </Text>
            <Text numberOfLines={1} style={{ color: summary.hasCritical ? shade("#ef4444") : shade("#94a3b8"), fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"], marginTop: 2 }}>
              {hasVital && reading ? reading : tc("calmNoVitals")}
            </Text>
          </View>
          <TouchableOpacity accessibilityRole="button" testID="calm-row-close" accessibilityLabel={tc("calmClose")} onPress={onClose} style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: shade("#94a3b8"), fontSize: 20 }}>✕</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
          {onQuickAdd ? <CalmMasterSearch query={query} onQueryChange={setQuery} jetOn={jetOn} onPick={pickHit} /> : null}
          {query.trim() ? null : <>
          <TimetableRowEntries entries={rowEvents.filter(isRowEntry)} labelOf={labelOf} col={col} onOpenEvent={then(onOpenEvent)} />
          <LabDrawDetail draws={labDraws ?? []} onOpen={then(onOpenLabs)} />

          {running.length > 0 ? (
            <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
              <Text style={{ color: shade("#64748b"), fontSize: 12, fontWeight: "700", marginBottom: 2 }}>{tc("trRunning")}</Text>
              {running.map(item => (
                <TouchableOpacity accessibilityRole="button"
                  key={item.id}
                  testID={`timetable-running-${item.id}`}
                  disabled={!onOpenRunning}
                  activeOpacity={0.7}
                  onPress={() => { onClose(); onOpenRunning?.(item, col) }}
                  style={{ opacity: item.stopped ? 0.55 : 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: shade("#141c26") }}
                >
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.color,
                    opacity: item.planned || item.plannedStop || item.plannedChange ? 0.5 : 1 }} />
                  <View style={{ flex: 1, paddingVertical: 6 }}>
                    <Text style={{ color: shade("#e2e8f0"), fontSize: 14, fontWeight: "600" }}>
                      {item.planned ? `${tc("plannedLabel")} · ` : item.plannedStop ? `${tc("plannedStopLabel")} · ` : item.plannedChange ? `${tc("plannedChangeLabel")} · ` : ""}{item.label}
                    </Text>
                    {item.total ? <Text testID={`running-total-${item.id}`} style={{ color: shade("#64748b"), fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] }}>Σ {item.total}</Text> : null}
                  </View>
                  <StoppedMark item={item} />
                  {item.stopUnconfirmed ? <Text style={{ color: shade("#fbbf24"), fontSize: 16, fontWeight: "900" }}>?</Text> : null}
                  {onOpenRunning ? <Text style={{ color: shade("#64748b"), fontSize: 18, paddingRight: 4 }}>⋯</Text> : null}
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {stopped && stopped.length > 0 ? <RowStopped stopped={stopped} col={col} label={tc("trStoppedLine")} onOpen={then(onOpenStopped)} /> : null}

          {onQuickAdd ? (
            <View style={{ paddingHorizontal: 14, paddingTop: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
                <Text style={{ color: shade("#64748b"), fontSize: 12, fontWeight: "700" }}>{tc("trAddNow")}</Text>
                <Text testID="calm-row-phase" style={{ color: shade("#475569"), fontSize: 12 }}>{tc(PHASE_LABEL[phase])}</Text>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{main.map(addButton)}</View>
              {more ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>{rest.map(addButton)}</View> : null}
              <TouchableOpacity accessibilityRole="button" testID="calm-row-more" onPress={() => setMore(open => !open)} style={{ minHeight: 44, justifyContent: "center", marginTop: 4 }}>
                <Text style={{ color: shade("#7dd3fc"), fontSize: 13, fontWeight: "700" }}>{more ? `${tc("calmLess")} ▴` : `${tc("calmMore")}: ${restNames} ▾`}</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          </>}
        </ScrollView>
      </View>
    </Modal>
  )
}
