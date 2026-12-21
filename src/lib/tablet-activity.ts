import * as SecureStore from "expo-secure-store"

/**
 * When a registered tablet was last touched, and the hospital's idle time then (quick login). Stored, so closing and
 * opening the app does not start the time again, and the limit is known before the server answers. A new sign-in
 * clears it (auth-context), or it would sign the next person out for the time the last one left the tablet.
 */
export type TabletActivity = { at: number; minutes: number | null }

const KEY = "lospor_tablet_activity"
// Natively a write is a Keystore operation: not one for every touch.
const SAVE_EVERY_MS = 10_000

export async function readTabletActivity(): Promise<TabletActivity | null> {
  try {
    const value = JSON.parse(await SecureStore.getItemAsync(KEY) ?? "null") as Partial<TabletActivity> | null
    if (!value || typeof value.at !== "number") return null
    return { at: value.at, minutes: typeof value.minutes === "number" ? value.minutes : null }
  } catch {
    return null
  }
}

export async function saveTabletActivity(activity: TabletActivity): Promise<void> {
  try { await SecureStore.setItemAsync(KEY, JSON.stringify(activity)) } catch { /* the running app still counts */ }
}

export async function clearTabletActivity(): Promise<void> {
  try { await SecureStore.deleteItemAsync(KEY) } catch { /* nothing was stored */ }
}

/** Whether a registered tablet has been left alone long enough to sign the person out. */
export function tabletIdleExpired(lastActivityAt: number, now: number, idleMinutes: number | null): boolean {
  return idleMinutes !== null && idleMinutes > 0 && now - lastActivityAt >= idleMinutes * 60_000
}

/**
 * Counts the idle time. Timers stop while a tablet sleeps, so a touch first checks whether the time had already
 * passed: the touch that wakes the tablet signs the last person out instead of starting their time again.
 */
export function createIdleGuard({ stored, now, onExpired, save }: {
  stored: TabletActivity | null
  now: () => number
  onExpired: () => void
  save: (activity: TabletActivity) => void
}) {
  let at = stored?.at ?? now()
  let minutes = stored?.minutes ?? null
  let savedAt = at
  let ended = false
  const store = () => { savedAt = at; save({ at, minutes }) }
  if (!stored) store()

  /** Signs out once the time has passed; false when it has. */
  const check = (): boolean => {
    if (ended) return false
    if (!tabletIdleExpired(at, now(), minutes)) return true
    ended = true
    onExpired()
    return false
  }
  return {
    check,
    touch: () => {
      if (!check()) return
      at = now()
      if (at - savedAt >= SAVE_EVERY_MS) store()
    },
    setMinutes: (next: number | null) => {
      if (ended || next === minutes) return
      minutes = next
      store()
    },
  }
}
