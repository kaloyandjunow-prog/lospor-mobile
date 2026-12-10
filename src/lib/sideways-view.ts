import { useSyncExternalStore } from "react"

/**
 * Whether the intraop lane view is open (10.13.0). It is drawn sideways over the cockpit; the in-app menu
 * (ActionSheetHost) reads this so a bar's menu is drawn sideways too, and a choice made from it brings the
 * cockpit back upright, where the sheets that follow are drawn.
 */
let open = false
const listeners = new Set<() => void>()

function set(next: boolean) {
  if (open === next) return
  open = next
  for (const listener of listeners) listener()
}

export const sidewaysView = {
  open: () => set(true),
  close: () => set(false),
  isOpen: () => open,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

export function useSidewaysViewOpen(): boolean {
  return useSyncExternalStore(sidewaysView.subscribe, sidewaysView.isOpen, sidewaysView.isOpen)
}
