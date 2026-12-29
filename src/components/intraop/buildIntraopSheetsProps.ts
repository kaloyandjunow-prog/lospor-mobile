import { chartedDoseRange } from "@/lib/charted-dose-range"
import type { Dispatch, SetStateAction } from "react"

import type { IntraopSheetsHostProps } from "@/components/intraop/IntraopSheetsHost"
import {
  buildIntraopMedicationSheetProps,
  type IntraopMedicationSheetBuilderProps,
} from "@/components/intraop/buildIntraopMedicationSheetProps"
import { caseEndCovering } from "@lospor/core/intraop-commands"
import { fluidProductTotals } from "@lospor/core/intraop-totals"
import { formatTs } from "@/lib/intraop-format"
import { formatDateHHMM, plannedRowTime } from "@/lib/intraop-projection"
import { slotIsoTimestamp } from "@/lib/intraop-row-quick-add"
import { buildPostopRoute } from "@/lib/postop-route"
import { premedicationSheetProps } from "@/components/intraop/premedication-sheet-props"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { defibrillationSheet } from "@/lib/defibrillation-knob"
import { jetSheet } from "@/lib/jet-sheet"

type SlotProps = IntraopSheetsHostProps["slot"]
type EditEventProps = IntraopSheetsHostProps["editEvent"]
type StartAtProps = IntraopSheetsHostProps["startAt"]
type EndCaseProps = IntraopSheetsHostProps["endCase"]
type PremedicationLibraryProps = IntraopSheetsHostProps["premedicationLibrary"]

export type IntraopSheetsBuilderProps = IntraopMedicationSheetBuilderProps & {
  /** The row the open entry sheet was opened from, for its title. */
  entryTs?: string | null
  slotOpen: SlotProps["visible"]
  slotTs: Date | null
  timeStr: string
  slotEventSearch: SlotProps["eventSearch"]
  slotCompExpanded: SlotProps["complicationExpanded"]
  likelyEvents?: SlotProps["likelyEvents"]
  eventsScreen?: SlotProps["eventsScreen"]
  onDismissLikely?: SlotProps["onDismissLikely"]
  CLINICAL_EVENT_CATS: SlotProps["eventCategories"]
  isGACase: SlotProps["isGACase"]
  setSlotOpen: (open: boolean) => void
  setSlotEventSearch: SlotProps["onEventSearchChange"]
  setSlotCompExpanded: (value: boolean | ((previous: boolean) => boolean)) => void
  openSlotEvent: SlotProps["onSelectEvent"]
  openDrug: (timestamp?: string) => void
  openAgent: (timestamp?: string, agentName?: string) => void
  activeAgents: SlotProps["activeAgents"]
  stopAgent: (name?: string, rowTs?: string | null) => void
  stopGasSettings: (rowTs?: string | null) => void
  openGasSettings: (timestamp?: string) => void
  editOpen: EditEventProps["visible"]
  editEv: EditEventProps["event"]
  editDose: EditEventProps["dose"]
  editTime: EditEventProps["time"]
  setEditOpen: (open: boolean) => void
  setEditDose: EditEventProps["onDoseChange"]
  setEditTime: EditEventProps["onTimeChange"]
  confirmEdit: EditEventProps["onConfirm"]
  /** For End at (10.1.0): the case start and its zone. */
  startRef: { current: Date | null }
  caseTimezone: string | null
  startAtOpen: StartAtProps["visible"]
  startAtInput: StartAtProps["value"]
  setStartAtOpen: (open: boolean) => void
  setStartAtInput: StartAtProps["onChange"]
  startAtDay: Pick<StartAtProps, "dayKey" | "todayKey" | "onDayChange">
  startCaseAt: StartAtProps["onStart"]
  endCaseOpen: EndCaseProps["visible"]
  endCaseAsked: boolean
  endCasePreset: EndCaseProps["preset"]
  setEndCaseOpen: (open: boolean) => void
  endCaseRunningItems: EndCaseProps["items"]
  afterEndItems: NonNullable<EndCaseProps["afterEnd"]>
  resolveAfterEnd: NonNullable<EndCaseProps["onResolveAfterEnd"]>
  setChosenEndTs: NonNullable<EndCaseProps["onChosenEnd"]>
  endCaseDecisions: EndCaseProps["decisions"]
  setEndCaseDecisions: (
    value: EndCaseProps["decisions"] | ((previous: EndCaseProps["decisions"]) => EndCaseProps["decisions"])
  ) => void
  finaliseCase: EndCaseProps["onFinalize"]
  timetable: Parameters<typeof fluidProductTotals>[0]
  log: Parameters<typeof caseEndCovering>[0]
  premedPickOpen: PremedicationLibraryProps["visible"]
  premedPickPhase: PremedicationLibraryProps["phase"]
  PREMED_LIBRARY: PremedicationLibraryProps["categories"]
  premedPickCat: PremedicationLibraryProps["openCategory"]
  premedPickDrug: PremedicationLibraryProps["drug"]
  premedPickDose: PremedicationLibraryProps["dose"]
  premedPickRoute: PremedicationLibraryProps["route"]
  setPremedPickOpen: (open: boolean) => void
  setPremedPickCat: Dispatch<SetStateAction<PremedicationLibraryProps["openCategory"]>>
  setPremedPickDrug: Dispatch<SetStateAction<PremedicationLibraryProps["drug"]>>
  setPremedPickDose: PremedicationLibraryProps["onDoseChange"]
  setPremedPickRoute: PremedicationLibraryProps["onRouteChange"]
  addSelectedPremedication: PremedicationLibraryProps["onAdd"]
  caseEnded: boolean
  continuedPostopItems: string[]
  tc: (key: ClinicalStringKey) => string
  router: { replace: (route: string) => void }
  id: string
}

export function buildIntraopSheetsProps(props: IntraopSheetsBuilderProps): IntraopSheetsHostProps {
  const {
    activeAgents, activeGas, slotOpen, slotTs, timeStr, slotEventSearch, slotCompExpanded, likelyEvents, eventsScreen, onDismissLikely,
    CLINICAL_EVENT_CATS, isGACase, setSlotOpen, setSlotEventSearch,
    setSlotCompExpanded, openSlotEvent, openDrug, openAgent, stopAgent, stopGasSettings,
    openGasSettings,
    editOpen, editEv, editDose, editTime, setEditOpen, setEditDose, setEditTime, confirmEdit,
    startAtOpen, startAtInput, setStartAtOpen, setStartAtInput, startCaseAt,
    startAtDay,
    endCaseOpen, endCaseAsked, endCasePreset, setEndCaseOpen, endCaseRunningItems, afterEndItems, resolveAfterEnd, setChosenEndTs, endCaseDecisions, setEndCaseDecisions,
    finaliseCase, premedPickOpen, premedPickPhase, PREMED_LIBRARY, premedPickCat,
    premedPickDrug, premedPickDose, premedPickRoute, setPremedPickOpen, setPremedPickCat,
    setPremedPickDrug, setPremedPickDose, setPremedPickRoute, addSelectedPremedication,
    caseEnded, continuedPostopItems, tc, router, id,
  } = props

  const medication = buildIntraopMedicationSheetProps(props)

  return {
    rowTime: props.entryTs ? formatTs(props.entryTs) : null,
    infusionRowTime: props.infActTs && !plannedRowTime(props.infActTs) ? formatTs(props.infActTs) : null,
    slot: {
      visible: slotOpen,
      title: `${slotTs ? formatDateHHMM(slotTs) : timeStr}`,
      eventSearch: slotEventSearch,
      complicationExpanded: slotCompExpanded,
      likelyEvents,
      eventsScreen,
      onDismissLikely,
      eventCategories: CLINICAL_EVENT_CATS,
      isGACase,
      activeAgents,
      activeGas,
      onClose: () => { setSlotOpen(false); setSlotEventSearch(""); setSlotCompExpanded(false) },
      onEventSearchChange: setSlotEventSearch,
      onToggleComplications: () => setSlotCompExpanded((value) => !value),
      onSelectEvent: openSlotEvent,
      onBrowseDrugs: () => { const ts = slotIsoTimestamp(slotTs); setSlotOpen(false); openDrug(ts) },
      onOpenDefibrillation: () => { const ts = slotIsoTimestamp(slotTs); setSlotOpen(false); if (ts) defibrillationSheet.open(ts) },
      onOpenJet: () => { const ts = slotIsoTimestamp(slotTs); setSlotOpen(false); if (ts) jetSheet.open(ts) },
      // Stops are recorded at the row the sheet was opened from.
      onStopAgent: name => { setSlotOpen(false); stopAgent(name, slotIsoTimestamp(slotTs)) },
      onChangeAgent: name => { const ts = slotIsoTimestamp(slotTs); setSlotOpen(false); openAgent(ts, name) },
      onOpenAgent: () => { const ts = slotIsoTimestamp(slotTs); setSlotOpen(false); openAgent(ts) },
      onStopGas: () => { setSlotOpen(false); stopGasSettings(slotIsoTimestamp(slotTs)) },
      onOpenGas: () => { const ts = slotIsoTimestamp(slotTs); setSlotOpen(false); openGasSettings(ts) },
    },
    ...medication,
    editEvent: {
      visible: editOpen,
      event: editEv,
      dose: editDose,
      time: editTime,
      doseRange: chartedDoseRange(editEv, medication.drug),
      onClose: () => setEditOpen(false),
      onDoseChange: setEditDose,
      onTimeChange: setEditTime,
      onConfirm: confirmEdit,
    },
    startAt: {
      visible: startAtOpen,
      value: startAtInput,
      onClose: () => setStartAtOpen(false),
      onChange: setStartAtInput,
      ...startAtDay,
      onStart: startCaseAt,
    },
    endCase: {
      visible: endCaseOpen,
      asked: endCaseAsked,
      preset: endCasePreset,
      onClose: () => setEndCaseOpen(false),
      items: endCaseRunningItems,
      afterEnd: afterEndItems,
      onResolveAfterEnd: resolveAfterEnd,
      onChosenEnd: setChosenEndTs,
      decisions: endCaseDecisions,
      fluidTotalsAt: endTs => fluidProductTotals(props.timetable, endTs && caseEndCovering(props.log, endTs).toISOString()),
      // The button ends the case and stays on the chart; the footer that follows offers the way to postop (10.9.0).
      continueLabel: tc("tfEndCase"),
      onDecision: (key, decision) => setEndCaseDecisions((previous) => ({ ...previous, [key]: decision })),
      onFinalize: finaliseCase,
      startedAt: props.startRef.current,
      timeZone: props.caseTimezone,
    },
    premedicationLibrary: premedicationSheetProps({
      open: premedPickOpen, phase: premedPickPhase, library: PREMED_LIBRARY, category: premedPickCat,
      drug: premedPickDrug, dose: premedPickDose, route: premedPickRoute, setOpen: setPremedPickOpen,
      setCategory: setPremedPickCat, setDrug: setPremedPickDrug, setDose: setPremedPickDose,
      setRoute: setPremedPickRoute, onAdd: addSelectedPremedication,
    }, { preop: props.preop, prospectiveGuidanceEnabled: props.prospectiveGuidanceEnabled, backLabel: tc("back") }),
    postopContinue: caseEnded ? {
      continuedItems: continuedPostopItems,
      continueLabel: tc("continuePostop"),
      onContinue: () => {
        router.replace(buildPostopRoute(id, continuedPostopItems))
      },
    } : undefined,
  }
}
