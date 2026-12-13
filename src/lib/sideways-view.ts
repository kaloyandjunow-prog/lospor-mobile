import { useSyncExternalStore } from "react"

/**
 * Whether the intraop lane view is open (10.13.0). It is drawn sideways over the cockpit; the in-app menu
 * (ActionSheetHost) reads this so a bar's menu is drawn sideways too, and a choice made from it brings the
 * cockpit back upright, where the sheets that follow are drawn.
 *
 * `turn` is the way the phone is held (10.13.2): 1 with its top to the left (the drawing is turned a quarter
 * clockwise), -1 with its top to the right (a quarter anticlockwise). The button opens it at 1; turning the phone
 * opens it, or turns it, to the side the phone was turned to.
 */
type State = { open: boolean; turn: 1 | -1 }
let state: State = { open: false, turn: 1 }
const listeners = new Set<() => void>()

function set(next: State) {
  if (state.open === next.open && state.turn === next.turn) return
  state = next
  for (const listener of listeners) listener()
}

export const sidewaysView = {
  open: (turn?: 1 | -1) => set({ open: true, turn: turn ?? (state.open ? state.turn : 1) }),
  close: () => set({ open: false, turn: state.turn }),
  isOpen: () => state.open,
  turn: () => state.turn,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

export function useSidewaysViewOpen(): boolean {
  return useSyncExternalStore(sidewaysView.subscribe, sidewaysView.isOpen, sidewaysView.isOpen)
}

export function useSidewaysTurn(): 1 | -1 {
  return useSyncExternalStore(sidewaysView.subscribe, sidewaysView.turn, sidewaysView.turn)
}
