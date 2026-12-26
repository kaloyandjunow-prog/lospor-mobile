import { useEffect, useRef, useState } from "react"
import { notEnteredText, otherUnitReason } from "@lospor/core/dose-entry"
import { usePendingQuickPick, type QuickPick, type QuickPickKind } from "@/lib/intraop-quick-pick"
import { usePreferences } from "@/lib/preferences-context"

/**
 * The sheets' side of the row panel's search (new layout). The item is chosen through the sheet's own select, exactly as
 * a tap in its list; a ready-made entry ("nor 8") then moves to its route and fills the box once the sheet shows that
 * route's unit. When the unit shown differs (a child's dose band, say), the box is left
 * empty and the sheet says what was not entered: its own suggested dose would be taken for the one typed.
 */
const unitKey = (unit: string) => unit.toLowerCase().replace(/\s+/g, "").replace(/^(µg|μg|ug)/, "mcg").replace(/\/(h|hour)$/, "/hr")
const sameUnit = (a?: string, b?: string) => !!a && !!b && unitKey(a) === unitKey(b)

/**
 * What the sheet says when the amount typed in the search was refused ("1000000000 was not entered..."), for as long as
 * its box is empty and the item is the one picked there.
 */
function useNotEntered(picked: string | undefined, value: string) {
  const [said, setSaid] = useState<{ name: string; text: string } | null>(null)
  // Left the item: chosen again from the list, it is an ordinary choice. Before the pick is applied, not after it.
  useEffect(() => { if (!picked) setSaid(null) }, [picked])
  const say = (pick: QuickPick, text = pick.notEntered) => setSaid(text ? { name: pick.name, text } : null)
  return { say, text: said && said.name === picked && !(Number(value) > 0) ? said.text : undefined }
}

function useFollowUp(pending: { current: (QuickPick & { routeAsked?: boolean }) | null }, input: {
  picked?: string
  route?: string
  /** The box's unit for this pick. */
  unitFor: (pick: QuickPick) => string
  changeRoute: (route: string) => void
  setValue: (value: string) => void
  setConcentration?: (value: string | undefined) => void
  say: (pick: QuickPick, text?: string) => void
}) {
  const { language } = usePreferences()
  useEffect(() => {
    const pick = pending.current
    if (!pick || input.picked !== pick.name) return
    if (pick.route && input.route !== pick.route && !pick.routeAsked) {
      pick.routeAsked = true
      input.changeRoute(pick.route)
      return
    }
    pending.current = null
    // Not the suggested dose in place of the one refused: it would be taken for it.
    if (pick.notEntered) input.setValue("")
    if (pick.concentration) input.setConcentration?.(pick.concentration)
    if (pick.amount == null) return
    const unit = input.unitFor(pick)
    const typedUnit = pick.entryUnit ?? pick.unit
    if (sameUnit(unit, typedUnit)) { input.setValue(String(pick.amount)); return }
    input.setValue("")
    input.say(pick, notEnteredText({ typed: `${pick.amount} ${typedUnit ?? ""}`, reason: otherUnitReason({ unit, locale: language }), locale: language }))
  })
}

export function useDrugQuickPick(input: {
  visible: boolean
  searchOnly: ReadonlyArray<{ name: string }>
  selectSearchOnly: (option: never) => void
  selectCanonical: (name: string) => void
  picked?: string
  route?: string
  unit: string
  changeRoute: (route: string) => void
  dose: string
  setDose: (value: string) => void
  setConcentration?: (value: string | undefined) => void
}): string | undefined {
  const pending = useRef<QuickPick | null>(null)
  const notEntered = useNotEntered(input.picked, input.dose)
  usePendingQuickPick("drug", input.visible, pick => {
    notEntered.say(pick)
    pending.current = pick.notEntered || pick.amount != null || pick.concentration || pick.route ? { ...pick } : null
    const option = pick.searchOnly ? input.searchOnly.find(drug => drug.name === pick.name) : undefined
    if (option) input.selectSearchOnly(option as never)
    else input.selectCanonical(pick.name)
  })
  const { unit } = input
  useFollowUp(pending, { picked: input.picked, route: input.route, unitFor: () => unit, changeRoute: input.changeRoute, setValue: input.setDose, setConcentration: input.setConcentration, say: notEntered.say })
  return notEntered.text
}

/** The infusion sheet: as the drug sheet, and the box's unit (the pump rate) when the entry asks for it. */
export function useInfusionQuickPick(input: {
  visible: boolean
  searchOnly: ReadonlyArray<{ name: string }>
  infusions: ReadonlyArray<{ name: string }>
  selectSearchOnly: (option: never) => void
  selectInfusion: (option: never) => void
  picked?: string
  route?: string
  unit: string
  changeRoute: (route: string) => void
  rate: string
  setRate: (value: string) => void
  setConcentration?: (value: string | undefined) => void
}): { entryUnit?: string; notEntered?: string } {
  const pending = useRef<QuickPick | null>(null)
  const notEntered = useNotEntered(input.picked, input.rate)
  // The rate box's starting unit (useInfusionRateFields' initialEntryUnit): the pump rate when the entry asks for it.
  const [entryUnit, setEntryUnit] = useState<string | undefined>(undefined)
  usePendingQuickPick("infusion", input.visible, pick => {
    notEntered.say(pick)
    pending.current = pick.notEntered || pick.amount != null || pick.concentration || pick.route ? { ...pick } : null
    setEntryUnit(pick.entryUnit)
    const option = pick.searchOnly ? input.searchOnly.find(drug => drug.name === pick.name) : undefined
    const drug = option ? undefined : input.infusions.find(item => item.name === pick.name)
    if (option) input.selectSearchOnly(option as never)
    else if (drug) input.selectInfusion(drug as never)
  })
  const { visible, unit } = input
  useEffect(() => { if (!visible) setEntryUnit(undefined) }, [visible])
  // The pump rate is the box's unit when asked for, whatever the drug's own unit is.
  useFollowUp(pending, { picked: input.picked, route: input.route, unitFor: pick => pick.entryUnit ?? unit, changeRoute: input.changeRoute, setValue: input.setRate, setConcentration: input.setConcentration, say: notEntered.say })
  return { entryUnit, notEntered: notEntered.text }
}

export function useFluidQuickPick(input: { visible: boolean; fluids: ReadonlyArray<{ name: string }>; select: (fluid: never) => void; picked?: string; value: string; setVolume: (value: string) => void; setRate: (value: string) => void }): string | undefined {
  const notEntered = useNotEntered(input.picked, input.value)
  usePendingQuickPick("fluid", input.visible, pick => {
    const fluid = input.fluids.find(item => item.name === pick.name)
    if (!fluid) return
    notEntered.say(pick)
    input.select(fluid as never)
    if (pick.notEntered) { input.setVolume(""); input.setRate("") }
    if (pick.amount != null) input.setVolume(String(pick.amount))
  })
  return notEntered.text
}

export function useAgentQuickPick(input: {
  visible: boolean
  agents: ReadonlyArray<{ name: string; color: string }>
  select: (agent: { name: string; color: string }) => void
  setPercent?: (value: number | null) => void
  prefill: (name: string) => number | null
  picked?: string
  percent?: number | null
}): string | undefined {
  const notEntered = useNotEntered(input.picked, String(input.percent ?? ""))
  usePendingQuickPick("agent", input.visible, pick => {
    const agent = input.agents.find(item => item.name === pick.name)
    if (!agent) return
    notEntered.say(pick)
    input.select(agent)
    input.setPercent?.(pick.notEntered ? null : pick.amount ?? input.prefill(agent.name))
  })
  return notEntered.text
}

/** The gas, jet and shock sheets: the setting picked, or what was not entered and why, for as long as the sheet is open. */
export function useSettingQuickPick(kind: Extract<QuickPickKind, "gas" | "jet" | "shock">, visible: boolean, apply: (pick: QuickPick) => void): string | undefined {
  const [said, setSaid] = useState<string | undefined>(undefined)
  usePendingQuickPick(kind, visible, pick => { setSaid(pick.notEntered); apply(pick) })
  useEffect(() => { if (!visible) setSaid(undefined) }, [visible])
  return said
}
