import { formatMessage, type AppLanguage } from "@/i18n/locale"
import { displayClinicalCode } from "@/lib/clinical-display"
import type { ActiveFluid } from "@/lib/intraop-log-event"
import { actionSheet } from "@/lib/notify"
import type { ClinicalStringKey } from "@/lib/preferences-context"

/** What the fluid sheet needs to ask about a fluid of the same kind already running. */
export type FluidConflictCheck = {
  running: ActiveFluid[]
  ask: (existing: ActiveFluid, choose: { stopFirst: () => void; parallel: () => void }) => void
  /** A bolus of the fluid that hangs as a bag: from that bag it is already in the bag's volume. */
  askSameBag?: (existing: ActiveFluid, choose: (fromRunningBag: boolean) => void) => void
}

/**
 * Starting a fluid while another of the same kind is still running (as the web chart asks, 10.10): only the clinician
 * knows whether the first bag is still going and both should run, or it has finished and this one replaces it. Stopping
 * it first opens the usual stop sheet (full bag, the calculated amount, or what actually went in). Cancel starts nothing.
 */
export function fluidConflictCheck(running: ActiveFluid[], tc: (key: ClinicalStringKey) => string, language: AppLanguage): FluidConflictCheck {
  return {
    running,
    ask: (existing, choose) => {
      const name = displayClinicalCode("option:INTRAOP_FLUID", existing.name, language, { label: existing.name })
      actionSheet(formatMessage(tc("fluidAlreadyRunning"), { name }), undefined, [
        { label: formatMessage(tc("fluidStopRunning"), { name }), onPress: choose.stopFirst },
        { label: tc("fluidRunParallel"), onPress: choose.parallel },
        { label: tc("cancelLabel"), cancel: true },
      ])
    },
    askSameBag: (existing, choose) => {
      const name = displayClinicalCode("option:INTRAOP_FLUID", existing.name, language, { label: existing.name })
      actionSheet(tc("fluidSameBagTitle"), formatMessage(tc("fluidSameBagHint"), { name, volume: String(existing.bagVolumeMl ?? existing.volume) }), [
        { label: tc("fluidSameBagYes"), onPress: () => choose(true) },
        { label: tc("fluidSameBagNo"), onPress: () => choose(false) },
        { label: tc("cancelLabel"), cancel: true },
      ])
    },
  }
}

/** The running fluid a new start of `category` (or, for an older entry without one, of the same name) would meet. */
export function runningFluidOfKind(running: readonly ActiveFluid[], fluid: { name: string; cat: string }, startTs: string): ActiveFluid | undefined {
  const at = Date.parse(startTs)
  return running.find(item => (item.category ? item.category === fluid.cat : item.name === fluid.name)
    && !(item.startTs && Date.parse(item.startTs) > at))
}
