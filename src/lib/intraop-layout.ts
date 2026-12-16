import * as SecureStore from "expo-secure-store"
import { useSyncExternalStore } from "react"

/**
 * How the intraop timetable is drawn on this device (10.13.0). Presentation only: both layouts show the same
 * saved chart and open the same menus and sheets, so nothing about a case depends on it.
 *
 * - classic: a tapped row opens in place, with the running items as cards and every add button in colour.
 * - calm: what runs sits in a dock under the tabs, the strips have names, empty stretches fold, a tapped row
 *   opens as a panel from below with four add buttons for the phase, and the lanes can be read sideways.
 *
 * Kept on the device, as the theme is: it is how this phone draws, not a clinical preference.
 */
export type IntraopLayout = "classic" | "calm"

export const INTRAOP_LAYOUT_KEY = "lospor_intraop_layout"

// 10.16: the newer layout is the default; a device that chose classic keeps it.
let current: IntraopLayout = "calm"
let loaded = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function parseIntraopLayout(value: string | null | undefined): IntraopLayout {
  return value === "classic" ? "classic" : "calm"
}

/** Reads the stored choice once; anything unreadable is the newer layout. */
export async function loadIntraopLayout(): Promise<IntraopLayout> {
  if (loaded) return current
  try {
    const stored = parseIntraopLayout(await SecureStore.getItemAsync(INTRAOP_LAYOUT_KEY))
    // A choice made while the read was on its way wins over what was stored.
    if (!loaded) current = stored
  } catch {
    // The newer layout, as on a new device.
  }
  loaded = true
  emit()
  return current
}

export async function setIntraopLayout(value: IntraopLayout): Promise<void> {
  current = value
  loaded = true
  emit()
  await SecureStore.setItemAsync(INTRAOP_LAYOUT_KEY, value).catch(() => {})
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!loaded) void loadIntraopLayout()
  return () => { listeners.delete(listener) }
}

const snapshot = () => current

export function useIntraopLayout(): IntraopLayout {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Tests only: back to a device that never chose. */
export function resetIntraopLayoutForTests() {
  current = "calm"
  loaded = false
  listeners.clear()
}
