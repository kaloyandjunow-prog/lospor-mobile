import type { SaveIntraopEvent, StampFor } from "@/lib/intraop-stamp"
import { useRef, useState } from "react"
import { runningFluidOfKind, type FluidConflictCheck } from "@/lib/fluid-conflict-question"
// The screen builds the question beside the hook that asks it.
export { fluidConflictCheck } from "@/lib/fluid-conflict-question"
import { uid } from "@/lib/intraop-log-event"
import type {
  ActiveFluid,
  FluidEntryMode,
  FluidRateChange,
  FluidSheetMode,
} from "@/lib/intraop-log-event"
import { calculatedFluidVolumeMl, fluidEntryModeOf } from "@/lib/fluid-entry"
import type { EndCaseStopContext } from "@/components/intraop/EndCaseSheet"
import { hangingBagOf } from "@lospor/core/intraop-fluids"
import type { PediatricFluidProfileRule } from "@lospor/core/clinical-rules"

type FluidOption = { name: string; cat: string; color: string }

// Fluid start/end. `activeFluids` is shared state (read elsewhere in the
// screen for the running-items strip and end-case sheet), so it's passed in
// rather than owned here — same as activeAgent in useAgentEntry.
export function useFluidEntry(
  save: SaveIntraopEvent,
  setEntryTs: (ts: string | null) => void,
  setActiveFluids: (updater: (prev: ActiveFluid[]) => ActiveFluid[]) => void,
  // Row time → instant to record (Core stamp rule). Defaults to now, to the minute.
  stampFor: StampFor = () => new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString(),
  // Another fluid of the same kind already running is asked about before this one starts (web parity).
  conflict?: FluidConflictCheck,
  // Charted in the very minute its total was entered by hand: it was given on top of that total (Core's rule).
  afterTotal: (fluid: { name: string; concentration?: string }, ts: string) => string = (_fluid, ts) => ts,
) {
  const [flOpen, setFlOpen]   = useState(false)
  const [flFluid, setFlFluid] = useState<FluidOption | null>(null)
  const [flVol, setFlVol]     = useState("")
  const [flEntryMode, setFlEntryMode] = useState<FluidSheetMode>("VOLUME")
  // Its own number: switching between bag and bolus never turns a bag's 500 mL into a bolus.
  const [flBolus, setFlBolus] = useState("")
  const [flRate, setFlRate] = useState("")
  const [flStartedAt, setFlStartedAt] = useState<string | null>(null)
  const [flConcentration, setFlConcentration] = useState<string | undefined>(undefined)
  const [flRoute, setFlRoute] = useState<string | undefined>(undefined)
  const [flRule, setFlRule] = useState<Pick<
    PediatricFluidProfileRule,
    "ruleKey" | "ruleVersion" | "sourceIds"
  > | null>(null)

  const [flEndOpen, setFlEndOpenState] = useState(false)
  // The new fluid waiting for the running one to be stopped first; started by that stop, dropped if the stop is not made.
  const afterStopRef = useRef<{ fluidId: string; start: () => void } | null>(null)
  const setFlEndOpen = (open: boolean) => {
    if (!open) afterStopRef.current = null
    setFlEndOpenState(open)
  }
  const [flEndTarget, setFlEndTarget] = useState<ActiveFluid | null>(null)
  const [flEndCustom, setFlEndCustom] = useState("")
  const [flEndRate, setFlEndRate] = useState("")
  // The row the end/rate sheet was opened from; null = now.
  const [flEndTs, setFlEndTs] = useState<string | null>(null)

  function resetFluidDraft() {
    setFlFluid(null)
    setFlVol("")
    setFlRate("")
    setFlBolus("")
    setFlEntryMode("VOLUME")
    setFlStartedAt(null)
    setFlConcentration(undefined)
    setFlRoute(undefined)
    setFlRule(null)
  }

  function openFluid(ts?: string) {
    setEntryTs(ts ?? null)
    resetFluidDraft()
    setFlStartedAt(ts ?? null)
    setFlOpen(true)
  }

  function confirmFluid() {
    if (!flFluid) return
    const rowTs = flStartedAt
    if (flEntryMode === "BOLUS") { confirmBolus(flFluid, rowTs); return }
    const bagVolumeMl = flEntryMode === "VOLUME" ? Number(flVol) : undefined
    const rate = flEntryMode === "RATE" ? flRate : undefined
    if (flEntryMode === "VOLUME" && (!Number.isFinite(bagVolumeMl) || bagVolumeMl! <= 0)) return
    if (flEntryMode === "RATE" && (!Number.isFinite(Number(rate)) || Number(rate) <= 0)) return
    const start = startFluid(flFluid, rowTs, flEntryMode, bagVolumeMl, rate)
    const running = conflict ? runningFluidOfKind(conflict.running, flFluid, stampFor(rowTs)) : undefined
    if (!conflict || !running) { start(); return }
    // Cancel leaves the sheet open with the choice as it was.
    conflict.ask(running, {
      parallel: start,
      stopFirst: () => {
        setFlOpen(false)
        // Stopped at the new one's time, then the new one starts.
        openFluidEnd(running, rowTs)
        afterStopRef.current = { fluidId: running.fluidId, start }
      },
    })
  }

  /**
   * A bolus is one entry on top of whatever runs: nothing starts, stops or changes its rate, so no question about a fluid
   * already running. Only a bag of this same fluid is asked about, for its volume must not count twice.
   */
  function confirmBolus(fluid: FluidOption, rowTs: string | null) {
    const volumeMl = Math.round(Number(flBolus))
    if (!Number.isFinite(volumeMl) || volumeMl <= 0) return
    const concentration = flConcentration, route = flRoute
    const at = afterTotal({ name: fluid.name, concentration }, stampFor(rowTs))
    const record = (fromRunningBag: boolean) => {
      setFlOpen(false)
      resetFluidDraft()
      void save({
        type: "fluid_start", fluidId: uid(), name: fluid.name, color: fluid.color, category: fluid.cat, concentration, drugRoute: route,
        fluidEntryMode: "VOLUME", bagVolumeMl: volumeMl, volume: String(volumeMl), bolus: true, ...(fromRunningBag ? { fromRunningBag } : {}),
      }, at)
    }
    const bag = conflict?.askSameBag ? hangingBagOf(conflict.running, { name: fluid.name, concentration }, at) : undefined
    if (bag) conflict!.askSameBag!(bag, record)
    else record(false)
  }

  /** The start, made now or once the running fluid is stopped: the sheet's values are taken as they are when confirmed. */
  function startFluid(fluid: FluidOption, rowTs: string | null, entryMode: FluidEntryMode, bagVolumeMl: number | undefined, rate: string | undefined) {
    const volume = entryMode === "VOLUME" ? flVol : ""
    const concentration = flConcentration, route = flRoute, rule = flRule
    return () => {
      const startedAt = afterTotal({ name: fluid.name, concentration }, stampFor(rowTs))
      const fl: ActiveFluid = {
        fluidId: uid(),
        name: fluid.name,
        volume,
        color: fluid.color,
        fluidEntryMode: entryMode,
        ...(bagVolumeMl !== undefined ? { bagVolumeMl } : {}),
        ...(rate !== undefined ? { initialRate: rate, rate, unit: "mL/h" as const } : {}),
        startTs: startedAt,
        rateChanges: [],
        category: fluid.cat,
        concentration,
        clinicalRuleKey: rule?.ruleKey,
        clinicalRuleVersion: rule?.ruleVersion,
        clinicalRuleSourceIds: rule?.sourceIds,
      }
      // Optimistic add + close the sheet synchronously, then fire the save.
      setActiveFluids(prev => [...prev, fl])
      setFlOpen(false)
      resetFluidDraft()
      void save({
        type: "fluid_start",
        fluidId: fl.fluidId,
        name: fl.name,
        volume: fl.volume,
        color: fl.color,
        category: fluid.cat,
        concentration,
        drugRoute: route,
        clinicalRuleKey: rule?.ruleKey,
        clinicalRuleVersion: rule?.ruleVersion,
        clinicalRuleSourceIds: rule?.sourceIds,
        fluidEntryMode: fl.fluidEntryMode,
        bagVolumeMl: fl.bagVolumeMl,
        rate: fl.rate,
        unit: fl.unit,
      }, startedAt)
    }
  }

  function openFluidEnd(fl: ActiveFluid, rowTs?: string | null) {
    afterStopRef.current = null
    setFlEndTs(rowTs ?? null)
    setFlEndTarget(fl)
    setFlEndCustom("")
    setFlEndRate(fl.rate ?? "")
    setFlEndOpen(true)
  }

  function confirmFluidEnd(administeredVolumeMl?: number) {
    if (!flEndTarget) return
    const fl = flEndTarget
    // Recorded at the row the stop was entered in, not when it was tapped.
    const endedAt = stampFor(flEndTs)
    const resolvedVolumeMl = administeredVolumeMl ?? calculatedFluidVolumeMl(fl, endedAt)
    const after = afterStopRef.current?.fluidId === fl.fluidId ? afterStopRef.current.start : null
    setActiveFluids(prev => prev.filter(x => x.fluidId !== fl.fluidId))
    setFlEndOpen(false); setFlEndTarget(null)
    void save({
      type: "fluid_end",
      fluidId: fl.fluidId,
      name: fl.name,
      color: fl.color,
      fluidEntryMode: fluidEntryModeOf(fl),
      administeredVolumeMl: resolvedVolumeMl,
      volume: String(resolvedVolumeMl),
    }, endedAt)
    // The fluid that replaces it, at the same time.
    after?.()
  }

  function changeFluidRate() {
    if (!flEndTarget || fluidEntryModeOf(flEndTarget) !== "RATE") return
    const numericRate = Number(flEndRate)
    if (!Number.isFinite(numericRate) || numericRate <= 0) return
    const changedAt = stampFor(flEndTs)
    const change: FluidRateChange = { ts: changedAt, rate: flEndRate, unit: "mL/h" }
    const targetId = flEndTarget.fluidId
    setActiveFluids(prev => prev.map(fluid => fluid.fluidId === targetId
      ? { ...fluid, rate: flEndRate, unit: "mL/h", rateChanges: [...(fluid.rateChanges ?? []), change] }
      : fluid))
    setFlEndTarget(current => current
      ? { ...current, rate: flEndRate, unit: "mL/h", rateChanges: [...(current.rateChanges ?? []), change] }
      : current)
    void save({
      type: "fluid_rate",
      fluidId: targetId,
      name: flEndTarget.name,
      color: flEndTarget.color,
      fluidEntryMode: "RATE",
      rate: flEndRate,
      unit: "mL/h",
    }, changedAt)
  }

  // Direct fluid stop used by end-case sheet (no modal, no flEndTarget state required)
  async function stopFluidDirect(fl: ActiveFluid, context?: EndCaseStopContext) {
    const endedAt = context?.endTs ?? stampFor(null)
    const administeredVolumeMl = context?.administeredVolumeMl ?? calculatedFluidVolumeMl(fl, endedAt)
    setActiveFluids(prev => prev.filter(x => x.fluidId !== fl.fluidId))
    await save({
      type: "fluid_end",
      fluidId: fl.fluidId,
      name: fl.name,
      color: fl.color,
      fluidEntryMode: fluidEntryModeOf(fl),
      administeredVolumeMl,
      volume: String(administeredVolumeMl),
      // A stop End case made: Resume offers to remove exactly these.
      ...(context ? { endCaseStop: true } : {}),
      // Stopped on the record at the end but going on after the case (recovery, ICU), as for an infusion, an agent and the gas.
      ...(context?.continuesAfterEnd ? { continuesAfterEnd: true } : {}),
    }, endedAt)
  }

  return {
    flOpen, setFlOpen, flFluid, setFlFluid, flVol, setFlVol,
    flEntryMode, setFlEntryMode, flRate, setFlRate, flBolus, setFlBolus, resetFluidDraft,
    flConcentration, setFlConcentration,
    flRoute, setFlRoute, flRule, setFlRule,
    flEndOpen, setFlEndOpen, flEndTarget, setFlEndTarget, flEndCustom, setFlEndCustom,
    flEndRate, setFlEndRate, changeFluidRate,
    openFluid, confirmFluid, openFluidEnd, confirmFluidEnd, stopFluidDirect,
  }
}
