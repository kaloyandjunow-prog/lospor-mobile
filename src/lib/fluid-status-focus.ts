/**
 * "Диуреза" or "кръвозагуба" chosen in the row panel's search: they are the case's totals and not entries of a row, so the
 * Fluids tab opens with that number ready to be entered. The tab may not be drawn yet, so the choice waits for it once.
 */
export type FluidStatusFocus = "urine" | "blood"

let wanted: FluidStatusFocus | null = null
const listeners = new Set<() => void>()

export const fluidStatusFocus = {
  ask(which: FluidStatusFocus) { wanted = which; listeners.forEach(listener => listener()) },
  /** What was asked for, left in place: a render may run twice. */
  current: () => wanted,
  clear() { wanted = null },
  onAsk(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
}
