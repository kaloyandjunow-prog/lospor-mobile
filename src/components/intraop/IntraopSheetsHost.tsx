import type { ComponentProps } from "react"

import { AgentSheet } from "@/components/intraop/AgentSheet"
import { DrugSheet } from "@/components/intraop/DrugSheet"
import { EditEventSheet } from "@/components/intraop/EditEventSheet"
import { EndCaseSheet } from "@/components/intraop/EndCaseSheet"
import { FluidEndSheet } from "@/components/intraop/FluidEndSheet"
import { FluidSheet } from "@/components/intraop/FluidSheet"
import { GasSettingsSheet } from "@/components/intraop/GasSettingsSheet"
import { InfusionActionSheet } from "@/components/intraop/InfusionActionSheet"
import { InfusionSheet } from "@/components/intraop/InfusionSheet"
import { PostopContinueFooter } from "@/components/intraop/PostopContinueFooter"
import { PremedicationLibrarySheet } from "@/components/intraop/PremedicationLibrarySheet"
import { SlotActionSheet } from "@/components/intraop/SlotActionSheet"
import { SheetRowTime } from "@/components/intraop/Sheet"
import { StartAtSheet } from "@/components/intraop/StartAtSheet"
import { VitalsSheet } from "@/components/intraop/VitalsSheet"

export type IntraopSheetsHostProps = {
  /** The time of the row an entry sheet was opened from; null when it was not opened from one. */
  rowTime?: string | null
  /** The same for a running infusion's sheet, whose title already says a planned time. */
  infusionRowTime?: string | null
  slot: ComponentProps<typeof SlotActionSheet>
  gas: ComponentProps<typeof GasSettingsSheet>
  drug: ComponentProps<typeof DrugSheet>
  vitals: ComponentProps<typeof VitalsSheet>
  infusion: ComponentProps<typeof InfusionSheet>
  infusionAction: ComponentProps<typeof InfusionActionSheet>
  fluid: ComponentProps<typeof FluidSheet>
  fluidEnd: ComponentProps<typeof FluidEndSheet>
  agent: ComponentProps<typeof AgentSheet>
  editEvent: ComponentProps<typeof EditEventSheet>
  startAt: ComponentProps<typeof StartAtSheet>
  endCase: ComponentProps<typeof EndCaseSheet>
  premedicationLibrary: ComponentProps<typeof PremedicationLibrarySheet>
  postopContinue?: ComponentProps<typeof PostopContinueFooter>
}

/**
 * Renders only the sheet that is actually open.
 *
 * All fourteen used to render on every parent render. `Modal` draws nothing
 * while hidden, so this looked free — but each component body still ran, and
 * those bodies filter the drug catalogue, build scenario lists and compute
 * doses. On-device measurement put the whole closed set at **1335–1652 ms per
 * intraop tab switch**, against 5–41 ms for the tab actually being opened. It
 * was the entire cost of switching tabs, spent on sheets nobody had touched.
 *
 * 8.3.3 did this for tabs; the sheets were missed. A closed sheet holds no
 * state worth preserving — it is rebuilt from props when it opens.
 */
export function IntraopSheetsHost({
  rowTime = null,
  infusionRowTime = null,
  slot,
  gas,
  drug,
  vitals,
  infusion,
  infusionAction,
  fluid,
  fluidEnd,
  agent,
  editEvent,
  startAt,
  endCase,
  premedicationLibrary,
  postopContinue,
}: IntraopSheetsHostProps) {
  return (
    <>
      {slot.visible ? <SlotActionSheet {...slot} /> : null}
      <SheetRowTime.Provider value={rowTime}>
        {gas.visible ? <GasSettingsSheet {...gas} /> : null}
        {drug.visible ? <DrugSheet {...drug} /> : null}
        {vitals.visible ? <VitalsSheet {...vitals} /> : null}
        {infusion.visible ? <InfusionSheet {...infusion} /> : null}
        {fluid.visible ? <FluidSheet {...fluid} /> : null}
        {agent.visible ? <AgentSheet {...agent} /> : null}
      </SheetRowTime.Provider>
      <SheetRowTime.Provider value={infusionRowTime}>
        {infusionAction.visible ? <InfusionActionSheet {...infusionAction} /> : null}
      </SheetRowTime.Provider>
      {fluidEnd.visible ? <FluidEndSheet {...fluidEnd} /> : null}
      {editEvent.visible ? <EditEventSheet {...editEvent} /> : null}
      {startAt.visible ? <StartAtSheet {...startAt} /> : null}
      {endCase.visible ? <EndCaseSheet {...endCase} /> : null}
      {premedicationLibrary.visible ? <PremedicationLibrarySheet {...premedicationLibrary} /> : null}
      {/* Not a modal — a footer that is part of the screen when postop is next. */}
      {postopContinue ? <PostopContinueFooter {...postopContinue} /> : null}
    </>
  )
}
