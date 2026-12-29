import { memo, useSyncExternalStore } from "react"
import { jetSheet } from "@/lib/jet-sheet"
import { TimetableRowEntries, isRowEntry } from "./TimetableRowEntries"
import { LabDrawDetail } from "@/components/intraop/LabDrawCell"
import type { IntraopLabDraw } from "@lospor/core/labs"
import { View, Text, TouchableOpacity } from "react-native"
import { useShade } from "@/theme/colors"
import { RowStopped, RunningStrips, StoppedMark } from "./TimetableRowParts"
import { TimetableRowCollapsed } from "./TimetableRowCollapsed"
import { timeAtCol, formatDateHHMM } from "@/lib/intraop-projection"
import type { LogEvent, ActiveInfusion, ActiveFluid, ActiveGasSettings } from "@/lib/intraop-log-event"
import type { ActiveAgent } from "@/lib/intraop-active-state"
import type { RunningItem, RowSummary } from "@/lib/intraop-running"
import type { IntraopAttentionAction } from "@lospor/core/intraop-attention"
import { SaveStateDot } from "./SaveStateMarks"
import { AttentionAnswers } from "./AttentionAnswers"
import { eventsSaveState, type ItemSaveState } from "@lospor/core/intraop-save-state"
import { useChartSaveState } from "@/lib/use-case-save-state"
import { rowGlowOf, useChartGlow } from "@/lib/case-activity-context"
import type { VitalsEntry } from "@/components/IntraopTimetable"
import { usePreferences, type ClinicalStringKey } from "@/lib/preferences-context"

export type QuickAddAction = "vital" | "bp" | "drug" | "infusion" | "fluid" | "agent" | "gas" | "jet" | "event" | "lab"

function quickAddButtons(tc: (key: ClinicalStringKey) => string, jetOn: boolean): { label: string; action: QuickAddAction; color: string }[] {
  return [
    { label: tc("trRowVitals"), action: "vital", color: "#22c55e" },
    { label: tc("trRowDrug"), action: "drug", color: "#3b82f6" },
    { label: tc("trRowInfusion"), action: "infusion", color: "#a855f7" },
    { label: tc("trRowFluid"), action: "fluid", color: "#06b6d4" },
    { label: tc("trRowAgent"), action: "agent", color: "#f59e0b" },
    { label: "FGF", action: "gas", color: "#818cf8" },
    // Jet is ticked among the ventilation modes: its sheet opens from here, at this column's time.
    ...(jetOn ? [{ label: tc("jetRow"), action: "jet" as const, color: "#5eead4" }] : []),
    // Last of the entry pills and before Event: a lab draw is a slower,
    // deliberate act than the four above it, and putting it under the thumb
    // beside Vitals would invite mistaps during a fast induction.
    { label: tc("trRowLabs"), action: "lab", color: "#14b8a6" },
    { label: tc("trRowEvent"), action: "event", color: "#6366f1" },
  ]
}

// One row of the vertical timetable (5-minute column): collapsed priority
// summary, or — when expanded — running items + a quick-add grid. Presentational;
// markup moved verbatim from cases/intraop/[id].tsx. Effects flow out via
// callbacks so the screen keeps owning state/sheets.
type TimetableRowProps = {
  col: number
  /** Lab draws taken in this row (usually none). */
  labDraws?: IntraopLabDraw[]
  onOpenLabs?: (takenAt: string) => void
  chartStart: Date
  rowHeight: number
  isNow: boolean
  isQuarter: boolean
  isExpanded: boolean
  nowSlotPercent: number
  vital?: VitalsEntry
  rowEvents: LogEvent[]
  running: RunningItem[]
  summary: RowSummary
  labelOf: (ev: LogEvent) => string
  activeInfusions: ActiveInfusion[]
  activeFluids: ActiveFluid[]
  activeAgents: NonNullable<ActiveAgent>[]
  activeGas: ActiveGasSettings
  onExpand: (col: number) => void
  onCollapse: () => void
  onManageInfusion: (inf: ActiveInfusion, col?: number) => void
  onEndFluid: (fl: ActiveFluid, col?: number) => void
  onEditGas: (col: number) => void
  /** A running jet's change or stop from this row (10.2.0). */
  onEditJet?: (col: number) => void
  onStopAgent: (name: string, col?: number) => void
  onQuickAdd: (col: number, action: QuickAddAction) => void
  /** Answers an unconfirmed stop in its row; absent on a watching screen. */
  onAnswerAttention?: (key: string, action: IntraopAttentionAction) => void
  /** 10.8.0: a tap on a running item opens its menu here (Stop, Change dose, ...). */
  onOpenRunning?: (item: RunningItem, col: number) => void
  /** 10.8.0: a tap on a line of the row opens its menu. */
  onOpenEvent?: (event: LogEvent) => void
  /** 10.8.0: items stopped before this row and not started again ("Stopped: ..."). */
  stopped?: Array<{ id: string; label: string; color: string; at: string }>
  onOpenStopped?: (id: string, col: number, title?: string) => void
}

function TimetableRowComponent({
  col, labDraws, onOpenLabs, chartStart, rowHeight, isNow, isQuarter, isExpanded, nowSlotPercent,
  vital, rowEvents, running, summary, labelOf,
  activeInfusions, activeFluids, activeAgents, activeGas,
  onExpand, onCollapse, onManageInfusion, onEndFluid, onEditGas, onEditJet, onStopAgent, onQuickAdd, onAnswerAttention,
  onOpenRunning, onOpenEvent, stopped, onOpenStopped,
}: TimetableRowProps) {
  const shade = useShade()
  const { tc } = usePreferences()
  const jetOn = useSyncExternalStore(jetSheet.subscribe, jetSheet.enabled, jetSheet.enabled)
  const t = timeAtCol(chartStart, col)
  const { criticalParts, normalParts, hasCritical } = summary
  const rowEntries = rowEvents.filter(isRowEntry)
  // From the queue itself (9.13.0): every entry in the row, every running
  // item's start, changes and stop, and the row's lab draws.
  const saveInput = useChartSaveState()
  const labsQueued = (labDraws?.length ?? 0) > 0 && saveInput.queuedSections.includes("intraop")
  const rowState: ItemSaveState | null = eventsSaveState(
    [...rowEvents.map(event => event.id), ...running.flatMap(item => item.eventIds ?? [])],
    saveInput,
  ) ?? (labsQueued ? "queued" : null)
  // Editing cues (10.15.0): something here another person just entered or changed.
  const chartGlow = useChartGlow()
  const glow = rowGlowOf([...rowEvents.map(event => event.id), ...running.flatMap(item => item.eventIds ?? [])], chartGlow)

  // ── Expanded row ───────────────────────────────────────────
  if (isExpanded) {
    return (
      <View style={{
        backgroundColor: shade("#0a1220"),
        borderBottomWidth: 2, borderBottomColor: shade("#f9731644"),
        borderTopWidth: isNow ? 1 : 0, borderTopColor: shade("#f9731633"),
      }}>
        {/* Header — tap to collapse */}
        <TouchableOpacity accessibilityRole="button"
          onPress={onCollapse}
          activeOpacity={0.7}
          style={{
            height: rowHeight, flexDirection: "row", alignItems: "center",
            paddingLeft: 12, paddingRight: 14,
            borderBottomWidth: 1, borderBottomColor: shade("#1a2a3a"),
          }}
        >
          <Text style={{
            color: shade("#fb923c"), fontSize: 13, fontWeight: "800",
            fontVariant: ["tabular-nums"], width: 42,
          }}>
            {formatDateHHMM(t)}
          </Text>
          <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 4, paddingHorizontal: 8 }}>
            {vital && (
              <View style={{ backgroundColor: shade("#1a3028"), borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
                <Text style={{ color: hasCritical ? shade("#ef4444") : shade("#22c55e"), fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                  {criticalParts.length > 0 ? criticalParts.join("  ") : normalParts.slice(0, 2).join("  ")}
                </Text>
              </View>
            )}
            {rowEvents.filter(ev => ev.type === "drug" || ev.type === "clinical_event").slice(0, 4).map(ev => (
              <View key={ev.id} style={{
                backgroundColor: (ev.color ?? shade("#3b82f6")) + "22",
                borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
                borderWidth: 1, borderColor: (ev.color ?? shade("#3b82f6")) + "55",
              }}>
                <Text style={{ color: ev.color ?? shade("#3b82f6"), fontSize: 12, fontWeight: "600" }}>
                  {labelOf(ev)}
                </Text>
              </View>
            ))}
          </View>
          <Text style={{ color: shade("#475569"), fontSize: 18, fontWeight: "300" }}>×</Text>
        </TouchableOpacity>

        {/* Running items first, then what was charted here, then what stopped earlier (10.8.0). */}
        {running.length > 0 && (
          <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
            <Text style={{
              color: shade("#475569"), fontSize: 12, fontWeight: "700",
              letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 8,
            }}>{tc("trRunning")}</Text>
            <View style={{ gap: 7 }}>
              {running.map(item => {
                const activeInf = activeInfusions.find(i => item.id === `inf-${i.infId}`)
                const activeFl  = activeFluids.find(f => item.id === `fluid-${f.fluidId}`)
                const runningAgent = activeAgents.find(agent => item.id === `agent-${agent.name}`)
                const isGasItem = item.id === "gas-settings"
                const isJetItem = item.id === "jet" || item.id.startsWith("jet-")
                // A planned item, or the row of a planned stop, is a marker, not a control.
                // A running item in a row after now is dashed like them, but it is a
                // control: a change made here is dated to this row (9.13.1).
                const marker = !!(item.planned || item.plannedStop || item.plannedChange)
                const dashed = marker || !!item.projected
                const legacyManage = !marker && !!(activeInf || activeFl || runningAgent || (isGasItem && activeGas) || (isJetItem && onEditJet))
                const canOpen = !!onOpenRunning || legacyManage
                return (
                  <View key={item.id}>
                  <TouchableOpacity accessibilityRole="button"
                    testID={`timetable-running-${item.id}`}
                    activeOpacity={canOpen ? 0.7 : 1}
                    onPress={() => {
                      // 10.8.0: the item's menu, at this row. Every stop and change is dated to the row.
                      if (onOpenRunning) { onOpenRunning(item, col); return }
                      if (!legacyManage) return
                      if (activeInf) onManageInfusion(activeInf, col)
                      else if (activeFl) onEndFluid(activeFl, col)
                      else if (isGasItem && activeGas) onEditGas(col)
                      else if (isJetItem) onEditJet?.(col)
                      else if (runningAgent) onStopAgent(runningAgent.name, col)
                    }}
                    style={{
                      flexDirection: "row", alignItems: "center", minHeight: 48, opacity: item.stopped ? 0.55 : 1,
                      backgroundColor: item.color + (dashed ? "08" : "14"),
                      borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                      borderWidth: 1, borderColor: item.color + "44", borderStyle: dashed ? "dashed" : "solid",
                      borderLeftWidth: 4, borderLeftColor: item.color,
                    }}
                  >
                    {(() => { const state = eventsSaveState(item.eventIds ?? [], saveInput); return state ? <SaveStateDot state={state} /> : null })()}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: item.color, fontSize: 14, fontWeight: "700" }}>
                        {item.planned ? `${tc("plannedLabel")} · ` : item.plannedStop ? `${tc("plannedStopLabel")} · ` : item.plannedChange ? `${tc("plannedChangeLabel")} · ` : ""}{item.label}
                      </Text>
                      {/* 10.8.0: what it has come to -- amount, volume with time and rate, or how long (Core, as the web lane's total). */}
                      {item.total ? <Text testID={`running-total-${item.id}`} style={{ color: shade("#94a3b8"), fontSize: 12, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] }}>Σ {item.total}</Text> : null}
                    </View>
                    {/* A stop entered ahead reached this row unconfirmed: answered in the bar under the tabs (10.8.0). */}
                    <StoppedMark item={item} />
                    {item.stopUnconfirmed ? <Text style={{ color: shade("#fbbf24"), fontSize: 16, fontWeight: "900", marginRight: 8 }}>?</Text> : null}
                    {canOpen ? <Text style={{ color: shade("#64748b"), fontSize: 18 }}>⋯</Text> : null}
                  </TouchableOpacity>
                  {/* Without the menu (older caller): the answers stay in the row. */}
                  {!onOpenRunning && item.stopUnconfirmed && item.stopEventId && onAnswerAttention ? (
                    <View style={{ marginTop: 6 }}>
                      <Text style={{ color: shade("#fbbf24"), fontSize: 12, fontWeight: "700", marginBottom: 6 }}>{tc("stopUnconfirmedLabel")}</Text>
                      <AttentionAnswers id={item.stopEventId} kind="unconfirmed_stop" onAnswer={onAnswerAttention} />
                    </View>
                  ) : null}
                  </View>
                )
              })}
            </View>
          </View>
        )}

        <LabDrawDetail draws={labDraws ?? []} onOpen={onOpenLabs} />

        <TimetableRowEntries entries={rowEntries} labelOf={labelOf} col={col} onEditJet={onEditJet} onOpenEvent={onOpenEvent} />

        {/* What stopped before this row and was not started again: one line, each name opens its menu (Resume, ...). */}
        {stopped && stopped.length > 0 ? <RowStopped stopped={stopped} col={col} label={tc("trStoppedLine")} onOpen={onOpenStopped} /> : null}

        {/* Quick-add grid */}
        <View style={{ paddingHorizontal: 14, paddingTop: running.length > 0 ? 4 : 12, paddingBottom: 16 }}>
          <Text style={{
            color: shade("#475569"), fontSize: 12, fontWeight: "700",
            letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 10,
          }}>{tc("trAddNow")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {quickAddButtons(tc, jetOn).map(btn => (
              <TouchableOpacity accessibilityRole="button"
                key={btn.action}
                testID={`timetable-quick-add-${btn.action}`}
                onPress={() => onQuickAdd(col, btn.action)}
                style={{
                  paddingHorizontal: 14, paddingVertical: 8, minHeight: 44, justifyContent: "center", borderRadius: 10,
                  backgroundColor: shade(btn.color) + "18",
                  borderWidth: 1, borderColor: shade(btn.color) + "44",
                }}
              >
                <Text style={{ color: shade(btn.color), fontSize: 12, fontWeight: "700" }}>
                  {btn.action === "gas" && activeGas ? tc("trRowGasActive") : btn.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    )
  }

  // ── Collapsed row ──────────────────────────────────────────
  return (
    <TimetableRowCollapsed col={col} t={t} rowHeight={rowHeight} isNow={isNow} isQuarter={isQuarter} nowSlotPercent={nowSlotPercent}
      vital={vital} summary={summary} labDraws={labDraws} rowState={rowState} strips={<RunningStrips running={running} />} onExpand={onExpand} glow={glow} />
  )
}

export const TimetableRow = memo(TimetableRowComponent, (prev, next) => {
  if (
    prev.col !== next.col ||
    prev.labDraws !== next.labDraws ||
    prev.chartStart !== next.chartStart ||
    prev.rowHeight !== next.rowHeight ||
    prev.isNow !== next.isNow ||
    prev.isQuarter !== next.isQuarter ||
    prev.isExpanded !== next.isExpanded ||
    prev.vital !== next.vital ||
    prev.rowEvents !== next.rowEvents ||
    prev.running !== next.running ||
    prev.summary !== next.summary ||
    prev.labelOf !== next.labelOf ||
    prev.onExpand !== next.onExpand ||
    prev.onCollapse !== next.onCollapse ||
    prev.onManageInfusion !== next.onManageInfusion ||
    prev.onEndFluid !== next.onEndFluid ||
    prev.onEditGas !== next.onEditGas ||
    prev.onEditJet !== next.onEditJet ||
    prev.onStopAgent !== next.onStopAgent ||
    prev.onQuickAdd !== next.onQuickAdd ||
    prev.onAnswerAttention !== next.onAnswerAttention ||
    prev.onOpenRunning !== next.onOpenRunning ||
    prev.onOpenEvent !== next.onOpenEvent ||
    prev.stopped !== next.stopped ||
    prev.onOpenStopped !== next.onOpenStopped
  ) {
    return false
  }
  if ((prev.isExpanded || next.isExpanded) && (
    prev.activeInfusions !== next.activeInfusions ||
    prev.activeFluids !== next.activeFluids ||
    prev.activeAgents !== next.activeAgents ||
    prev.activeGas !== next.activeGas
  )) {
    return false
  }
  return !next.isNow || prev.nowSlotPercent === next.nowSlotPercent
})
