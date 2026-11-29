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

export async function initClockZone(
  fetcher: () => Promise<Response> = () => apiFetch("/api/capabilities", { method: "GET" }),
  storage: Storage = deviceStorage,
): Promise<void> {
  if (started) return
  started = true
  setDeploymentClockZone(await storage.get())
  try {
    const response = await fetcher()
    if (!response.ok) return
    const zone = parseClockZone(await response.json().catch(() => null))
    setDeploymentClockZone(zone)
    await storage.set(zone)
  } catch {
    // Offline: the remembered zone stands.
  }
}

/** For tests. */
export function resetClockZoneForTests(): void {
  started = false
  setDeploymentClockZone(null)
}
