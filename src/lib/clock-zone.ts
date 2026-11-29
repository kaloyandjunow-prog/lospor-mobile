import { AppState } from "react-native"
import * as SecureStore from "expo-secure-store"
import { parseClockZone, setDeploymentClockZone } from "@lospor/core/clinical-zone"
import { apiFetch } from "./api"

/**
 * The deployment's clinical time zone on the phone and the PWA (10.9.0): read from /api/capabilities when the app starts,
 * and kept on the device for the next start without a network. A zone does not go stale the way a clock offset does: it
 * changes only when the hospital changes it in Status, and the next answer replaces it. Serverless declares none.
 */
const KEY = "lospor_clock_zone_v1"

type Storage = { get: () => Promise<string | null>; set: (zone: string | null) => Promise<void> }

const deviceStorage: Storage = {
  get: () => SecureStore.getItemAsync(KEY).catch(() => null),
  set: zone => (zone ? SecureStore.setItemAsync(KEY, zone) : SecureStore.deleteItemAsync(KEY)).catch(() => {}),
}

let started = false
// Whether the deployment has answered in this session; until it has, every call asks again (10.9.0).
let answered = false
let inFlight: Promise<void> | null = null
let listening = false

export async function initClockZone(
  fetcher: () => Promise<Response> = () => apiFetch("/api/capabilities", { method: "GET" }),
  storage: Storage = deviceStorage,
): Promise<void> {
  if (answered) return
  if (inFlight) return inFlight
  inFlight = (async () => {
    if (!started) {
      started = true
      setDeploymentClockZone(await storage.get())
      // A first answer missed (the hospital network down at start) is asked for again when the app comes back to the front.
      if (!listening) {
        listening = true
        AppState.addEventListener("change", state => { if (state === "active") void initClockZone(fetcher, storage) })
      }
    }
    try {
      const response = await fetcher()
      if (!response.ok) return
      const zone = parseClockZone(await response.json().catch(() => null))
      setDeploymentClockZone(zone)
      await storage.set(zone)
      answered = true
    } catch {
      // Offline: the remembered zone stands, and the next call asks again.
    }
  })().finally(() => { inFlight = null })
  return inFlight
}

/** For tests. */
export function resetClockZoneForTests(): void {
  started = false
  answered = false
  inFlight = null
  setDeploymentClockZone(null)
}
