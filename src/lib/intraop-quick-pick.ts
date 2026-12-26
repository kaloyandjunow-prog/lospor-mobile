import { useEffect, useRef } from "react"

/**
 * The row panel's search (new layout): what was chosen there, handed to the sheet that records it. The panel opens the
 * sheet at the row's time as its own button would, and the sheet, once shown, chooses the item through the same path as
 * a tap in its own list, so doses, child bands and allergy checks are the sheet's own. One pick at a time.
 */
export type QuickPickKind = "drug" | "infusion" | "fluid" | "agent" | "event" | "gas" | "jet" | "shock" | "vital"
export type QuickPick = {
  kind: QuickPickKind
  name: string
  searchOnly?: boolean
  complication?: boolean
  /** A proposal from a typed number ("nor 8"): the value for the sheet's box, in this unit, on this route. */
  amount?: number
  unit?: string
  route?: string
  /** A strength chosen instead of an amount ("lido 2%"). */
  concentration?: string
  /** The infusion box's unit when it is not the drug's own: the pump rate. */
  entryUnit?: string
  /** The amount typed was refused in the search: what to say, with the box left empty instead of a suggested dose. */
  notEntered?: string
  /** Which setting the amount is, for the gas, jet and shock sheets. */
  field?: SettingField
  /** A blood pressure typed in the search ("120/70"), charted without opening the vitals sheet. */
  pressure?: { systolic: number; diastolic: number }
}

export type SettingField = "fgf" | "fio2" | "pressure" | "rate" | "energy"

let pending: QuickPick | null = null

export const quickPick = {
  set(pick: QuickPick) { pending = pick },
  /** The pick for this sheet, taken so it is applied once; null when none waits for it. */
  take(kind: QuickPickKind): QuickPick | null {
    if (pending?.kind !== kind) return null
    const pick = pending
    pending = null
    return pick
  },
  waiting: (kind: QuickPickKind) => pending?.kind === kind,
  clear() { pending = null },
}

/** Applies a waiting pick when the sheet is shown. */
export function usePendingQuickPick(kind: QuickPickKind, visible: boolean, apply: (pick: QuickPick) => void) {
  const applyRef = useRef(apply)
  // Kept current before the effect below reads it (effects run in order).
  useEffect(() => { applyRef.current = apply })
  useEffect(() => {
    if (!visible) return
    const pick = quickPick.take(kind)
    if (pick) applyRef.current(pick)
  }, [kind, visible])
}

type Listener = () => void
type Named = { name: string; color?: string; unit?: string }
/** A route's dose rules as the option library gives them (Core's RouteProfile): only what a proposal needs. */
export type QuickPickProfile = { unit: string; min: number; max: number; concentrationOptions?: string[] }
type Profiles = Readonly<Record<string, Readonly<Record<string, QuickPickProfile>>>>

/** What can be charted, as the screen's options give it: published by useIntraopOptions, read by the row panel. */
export type QuickPickCatalog = {
  drugCats: ReadonlyArray<{ cat: string; color: string; drugs: readonly Named[] }>
  searchOnlyDrugs: ReadonlyArray<Named & { category?: string }>
  infusions: readonly Named[]
  searchOnlyInfusions: ReadonlyArray<Named & { category?: string }>
  fluids: ReadonlyArray<Named & { cat: string }>
  agents: readonly Named[]
  eventCats: ReadonlyArray<{ cat: string; color: string; isComplication?: boolean; events: ReadonlyArray<{ code?: string; label: string; labelBg?: string | null }> }>
  /** Per medicine: its routes in order, each route's rules, and the rules without a route. */
  drugRoutes?: Readonly<Record<string, readonly string[]>>
  drugProfiles?: Profiles
  drugBase?: Readonly<Record<string, QuickPickProfile>>
  infusionRoutes?: Readonly<Record<string, readonly string[]>>
  infusionProfiles?: Profiles
  infusionBase?: Readonly<Record<string, QuickPickProfile>>
}

const EMPTY: QuickPickCatalog = { drugCats: [], searchOnlyDrugs: [], infusions: [], searchOnlyInfusions: [], fluids: [], agents: [], eventCats: [] }
let catalog: QuickPickCatalog = EMPTY
const listeners = new Set<Listener>()

export const quickPickCatalog = {
  set(next: QuickPickCatalog) { if (next !== catalog) { catalog = next; listeners.forEach(listener => listener()) } },
  get: () => catalog,
  subscribe(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
}

/** Publishes the screen's options while it is open. */
export function usePublishQuickPickCatalog(next: QuickPickCatalog) {
  const { drugCats, searchOnlyDrugs, infusions, searchOnlyInfusions, fluids, agents, eventCats,
    drugRoutes, drugProfiles, drugBase, infusionRoutes, infusionProfiles, infusionBase } = next
  useEffect(() => {
    quickPickCatalog.set({ drugCats, searchOnlyDrugs, infusions, searchOnlyInfusions, fluids, agents, eventCats,
      drugRoutes, drugProfiles, drugBase, infusionRoutes, infusionProfiles, infusionBase })
  }, [drugCats, searchOnlyDrugs, infusions, searchOnlyInfusions, fluids, agents, eventCats,
    drugRoutes, drugProfiles, drugBase, infusionRoutes, infusionProfiles, infusionBase])
  useEffect(() => () => quickPickCatalog.set(EMPTY), [])
}
