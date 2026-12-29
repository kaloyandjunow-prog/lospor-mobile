import { useEffect, useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import type { IntraopAttentionAction, IntraopAttentionKind } from "@lospor/core/intraop-attention"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import type { PumpTotalUnit } from "@lospor/core/intraop-types"
import { AttentionAnswers } from "./AttentionAnswers"
import { CELL_MENU_COPY } from "@/lib/intraop-cell-menu-copy"
import { Sheet } from "./Sheet"
import { PumpTotalField } from "./TciSheetFields"
import { usePreferences } from "@/lib/preferences-context"
import { clockTimeFromHhmm, formatClockTime } from "@lospor/core/time-entry"
import { TimeWheel } from "@/components/TimeWheel"
import { formatCaseDuration } from "@lospor/core/intraop-commands"
import { useShade } from "@/theme/shade"
import { DayStepper } from "@/components/DayStepper"
import { useEndCaseTime, type EndCasePreset } from "@/lib/use-end-case-time"
import { serverNow } from "@/lib/server-clock"
import { FluidTotalsEditor, type OpenFluidTotal } from "./FluidTotalsEditor"

export type EndCaseStopContext = {
  endTs: string
  administeredVolumeMl?: number
  /** A TCI infusion: the pump's own total, when entered (2026-10-19). */
  pump?: { value: number; unit: PumpTotalUnit }
  /** 10.8.0: stopped on the record at the end, going on after the case (recovery, ICU). */
  continuesAfterEnd?: boolean
}

export type EndCaseCleanupItem = {
  key: string
  label: string
  sublabel: string
  color: string
  onStop: (context?: EndCaseStopContext) => void | Promise<void>
  fluidVolume?: {
    mode: "VOLUME" | "RATE"
    atEnd: (endTs: string) => number
  }
  /** A TCI infusion takes the pump's total on its stop, as the action sheet does. */
  pumpTotal?: { amountUnit: "mg" | "mcg" }
}

/** An entry dated after the end (a planned item): it must be resolved before finalising. */
export type EndCaseAfterEndItem = {
  id: string
  /** From Core's intraop-attention: which question, and so which two answers. */
  kind: IntraopAttentionKind
  label: string
  time: string
  color: string
}

type Props = {
  visible: boolean
  onClose: () => void
  items: EndCaseCleanupItem[]
  afterEnd?: EndCaseAfterEndItem[]
  /** "delete": it did not happen. "move": it happened, by the end time. */
  onResolveAfterEnd?: (id: string, action: IntraopAttentionAction) => void
  decisions: Record<string, "stop" | "continue">
  continueLabel: string
  onDecision: (key: string, decision: "stop" | "continue") => void
  onFinalize: (continuedItems: string[], endTs: string, fluidTotals?: { row: FluidProductTotal; volumeMl: number | null }[]) => void
  /** Every fluid given by this end, stopped ones too, with its total (one row a fluid). */
  fluidTotalsAt?: (endTs: string) => FluidProductTotal[]
  /** The case start and zone, for End at (10.1.0). */
  startedAt?: Date | null
  timeZone?: string | null
  /** The end chosen with End at, or null for End now: entries after it are asked about here (10.1.0). */
  onChosenEnd?: (endTs: string | null) => void
  /** Opened by itself because the case was started 12 hours back or more: it asks whether the case has ended (10.9.0). */
  asked?: boolean
  /** Opens on this end (End at): a time given on the Time tab, or the end already saved. */
  preset?: EndCasePreset | null
}

export function EndCaseSheet({
  visible,
  onClose,
  items,
  afterEnd = [],
  onResolveAfterEnd,
  decisions,
  continueLabel,
  onDecision,
  onFinalize,
  fluidTotalsAt,
  startedAt = null,
  timeZone = null,
  onChosenEnd,
  asked = false,
  preset = null,
}: Props) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const end = useEndCaseTime(startedAt, timeZone, asked, preset)
  const wheel = clockTimeFromHhmm(end.hhmm) ?? { hour: 0, minute: 0 }
  // Entries after a chosen end are answered before the case ends, not after.
  const chosenEnd = end.mode === "at" ? end.endTs : null
  useEffect(() => { onChosenEnd?.(chosenEnd) }, [chosenEnd, onChosenEnd])
  // Totals entered here; nothing is saved until the case is ended. null: back to the calculated amount.
  const [totalDrafts, setTotalDrafts] = useState<Record<string, number | null>>({})
  // A number in a box still open is on screen, so confirming the end takes it as it stands.
  const [openTotal, setOpenTotal] = useState<OpenFluidTotal | null>(null)
  const savedRows = fluidTotalsAt?.(end.endTs ?? serverNow().toISOString()) ?? []
  const fluidRows = savedRows.map(row => {
    const draft = totalDrafts[row.key]
    return draft === undefined ? row : { ...row, manualMl: draft, countedMl: draft ?? row.calculatedMl }
  })
  const [pumpTotals, setPumpTotals] = useState<Record<string, EndCaseStopContext["pump"]>>({})
  const allDecided = items.length === 0 || items.every(item => !!decisions[item.key])
  // Nothing may remain after the end (1.4.9).
  const canFinalize = allDecided && afterEnd.length === 0 && end.endTs != null

  function close() {
    setTotalDrafts({})
    setOpenTotal(null)
    setPumpTotals({})
    onClose()
  }

  return (
    <Sheet visible={visible} onClose={close} title={tc("endCaseTitle")} full>
      {asked ? <Text testID="end-case-asked" style={{ color:shade("#fbbf24"), fontSize:13, fontWeight:"700", marginBottom:10 }}>{tc("endCaseAsked")}</Text> : null}
      {/* End now, or at a chosen day and time -- the way Start at works (10.1.0). */}
      <View style={{ flexDirection:"row", gap:8, marginBottom:10 }}>
        {(["now", "at"] as const).map(mode => (
          <TouchableOpacity accessibilityRole="button" key={mode} testID={`end-case-mode-${mode}`} onPress={() => end.setMode(mode)}
            style={{ flex:1, minHeight:44, borderRadius:10, alignItems:"center", justifyContent:"center",
              backgroundColor: end.mode === mode ? shade("#1e3a5f") : shade("#1c1c1c"),
              borderWidth:1, borderColor: end.mode === mode ? shade("#3b82f6") : shade("#334155") }}>
            <Text style={{ color: end.mode === mode ? shade("#93c5fd") : shade("#94a3b8"), fontWeight:"700", fontSize:13 }}>
              {mode === "now" ? tc("endCaseNow") : tc("endCaseAt")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {end.mode === "at" && (
        <View testID="end-case-at" style={{ marginBottom:12 }}>
          <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1.2, textTransform:"uppercase", marginBottom:6 }}>
            {tc("endCaseAtLabel")}
          </Text>
          <DayStepper value={end.dayKey} onChange={end.setDayKey} todayKey={end.todayKey} min={end.startKey} max={end.todayKey}
            language={language} label={tc("timingEndDate")} testID="end-case-at-day" />
          <TimeWheel hour={wheel.hour} minute={wheel.minute} onChange={value => end.setHhmm(formatClockTime(value))} labels={CELL_MENU_COPY[language === "bg" ? "bg" : "en"].wheel} />
          {end.endTs && startedAt && !end.error ? (
            <Text testID="end-case-duration" style={{ color:shade("#94a3b8"), fontSize:13, fontWeight:"700", textAlign:"center", marginTop:6 }}>
              {tc("endCaseDuration")}: {formatCaseDuration(Date.parse(end.endTs) - startedAt.getTime())}
            </Text>
          ) : null}
          {end.error ? (
            <Text testID="end-case-at-error" style={{ color:shade("#f87171"), fontSize:12, marginTop:6 }}>
              {end.error === "before_start" ? tc("endCaseAtBeforeStart") : end.error === "future" ? tc("endCaseAtFuture") : tc("endCaseAtInvalid")}
            </Text>
          ) : null}
        </View>
      )}
      <Text style={{ color:shade("#94a3b8"), fontSize:13, marginBottom:16 }}>
        {items.length === 0
          ? tc("endCaseReady")
          : tc("endCaseChoose")}
      </Text>
      {items.map(item => {
        const dec = decisions[item.key]
        return (
          <View key={item.key} style={{ marginBottom:10,
            backgroundColor:item.color+"1a", borderRadius:12, padding:12,
            borderWidth:1, borderColor:item.color+"44" }}>
            <View style={{ marginBottom:8 }}>
              <Text style={{ color:item.color, fontWeight:"700" }}>{item.label}</Text>
              <Text style={{ color:shade("#94a3b8"), fontSize:12 }}>{item.sublabel}</Text>
            </View>
            {dec === "stop" && item.pumpTotal ? (
              <View style={{ marginBottom:10 }}>
                <PumpTotalField key={item.key} amountUnit={item.pumpTotal.amountUnit} color={item.color}
                  onChange={pump => setPumpTotals(current => ({ ...current, [item.key]: pump }))} />
              </View>
            ) : null}
            <View style={{ flexDirection:"row", gap:8 }}>
              <TouchableOpacity accessibilityRole="button"
                onPress={() => onDecision(item.key, "stop")}
                style={{ flex:1, paddingVertical:8, borderRadius:8, alignItems:"center", justifyContent:"center", paddingHorizontal:8,
                  backgroundColor: dec === "stop" ? shade("#2a0a0a") : shade("#1c1c1c"),
                  borderWidth:1, borderColor: dec === "stop" ? shade("#ef4444") : shade("#ef444433") }}>
                <Text style={{ color: dec === "stop" ? shade("#ef4444") : shade("#64748b"),
                  fontWeight:"700", fontSize:13, textAlign:"center" }}>{tc("stopLabel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button"
                onPress={() => onDecision(item.key, "continue")}
                style={{ flex:1, paddingVertical:8, borderRadius:8, alignItems:"center", justifyContent:"center", paddingHorizontal:8,
                  backgroundColor: dec === "continue" ? shade("#0a1f2a") : shade("#1c1c1c"),
                  borderWidth:1, borderColor: dec === "continue" ? shade("#38bdf8") : shade("#38bdf833") }}>
                <Text style={{ color: dec === "continue" ? shade("#38bdf8") : shade("#64748b"),
                  fontWeight:"700", fontSize:13, textAlign:"center" }}>{tc("continuePostopShort")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )
      })}
      {fluidRows.length > 0 ? (
        <View style={{ marginBottom:14 }}>
          <FluidTotalsEditor rows={fluidRows} onDraft={setOpenTotal} onSet={(row, volumeMl) => setTotalDrafts(current => ({ ...current, [row.key]: volumeMl }))} />
        </View>
      ) : null}
      {afterEnd.length > 0 && (
        <View testID="end-case-after-end" style={{ marginTop:6, marginBottom:10 }}>
          <Text style={{ color:shade("#fbbf24"), fontWeight:"700", fontSize:13 }}>{tc("endCaseAfterEndTitle")}</Text>
          <Text style={{ color:shade("#94a3b8"), fontSize:12, marginBottom:8 }}>{tc("endCaseAfterEndHint")}</Text>
          {afterEnd.map(entry => (
            <View key={entry.id} style={{ marginBottom:8, backgroundColor:entry.color+"14", borderRadius:10, padding:10,
              borderWidth:1, borderStyle:"dashed", borderColor:entry.color+"66" }}>
              <Text style={{ color:entry.color, fontWeight:"700", marginBottom:6 }}>{entry.time} · {entry.label}</Text>
              <AttentionAnswers id={entry.id} kind={entry.kind} onAnswer={(id, action) => onResolveAfterEnd?.(id, action)} />
            </View>
          ))}
          <Text style={{ color:shade("#fbbf24"), fontSize:12 }}>{tc("endCaseFinaliseBlocked")}</Text>
        </View>
      )}
      {allDecided && (
        <TouchableOpacity accessibilityRole="button"
          testID="end-case-finalize"
          disabled={!canFinalize}
          onPress={async () => {
            if (!end.endTs) return
            const endTs = end.endTs
            // Run all stops concurrently instead of one full round-trip at a
            // time — each item's local optimistic update no longer needs to
            // wait for the previous item's network save to finish.
            // 10.8.0: everything stops on the record at the end time; what goes on after
            // the case (recovery, ICU) is marked so, the same as on the web.
            await Promise.all(items.filter(item => decisions[item.key] === "stop" || decisions[item.key] === "continue").map(item => {
              const goesOn = decisions[item.key] === "continue" ? { continuesAfterEnd: true } : {}
              if (!item.fluidVolume) return item.onStop({ endTs, ...goesOn, ...(pumpTotals[item.key] ? { pump: pumpTotals[item.key] } : {}) })
              return item.onStop({ endTs, administeredVolumeMl: item.fluidVolume.atEnd(endTs), ...goesOn })
            }))
            const continued = items
              .filter(item => decisions[item.key] === "continue")
              .map(item => `${item.label} (${item.sublabel})`)
            const drafts = openTotal?.volumeMl != null && openTotal.volumeMl !== openTotal.row.countedMl ? { ...totalDrafts, [openTotal.row.key]: openTotal.volumeMl } : totalDrafts
            const totals = savedRows.flatMap(row => drafts[row.key] === undefined ? [] : [{ row, volumeMl: drafts[row.key]! }])
            setTotalDrafts({})
            setOpenTotal(null)
            setPumpTotals({})
            onFinalize(continued, endTs, totals)
          }}
          style={{ marginTop:8, backgroundColor:canFinalize ? shade("#1a2e1a") : shade("#1c1c1c"), borderRadius:12,
            padding:18, alignItems:"center", borderWidth:1, borderColor:shade("#22c55e") }}>
          <Text style={{ color:shade("#86efac"), fontWeight:"700", fontSize:16 }}>
            {continueLabel}
          </Text>
        </TouchableOpacity>
      )}
    </Sheet>
  )
}
