import * as SecureStore from "expo-secure-store"
import { QUICK_LOGIN_DEVICE_HEADER } from "@lospor/core/quick-login"

/**
 * The registered tablet's own secret (quick login, 2026-12-11), stored like the session token: SecureStore, which
 * is a localStorage shim in the PWA. Kept apart from quick-login.ts so the password sign-in in api.ts can send it.
 */
const TABLET_SECRET_KEY = "lospor_quick_login_tablet"
let cachedSecret: string | null | undefined

export async function getTabletSecret(): Promise<string | null> {
  if (cachedSecret !== undefined) return cachedSecret
  try {
    cachedSecret = await SecureStore.getItemAsync(TABLET_SECRET_KEY)
  } catch {
    // A read that failed once (a locked Keystore) is not "not registered": do not remember it, ask again next time.
    return null
  }
  return cachedSecret
}

export async function setTabletSecret(secret: string | null): Promise<void> {
  cachedSecret = secret
  try {
    if (secret) await SecureStore.setItemAsync(TABLET_SECRET_KEY, secret)
    else await SecureStore.deleteItemAsync(TABLET_SECRET_KEY)
  } catch { /* the in-memory copy still serves this session */ }
}

/** The tablet header for a sign-in request, when this device is a registered tablet. */
export async function tabletHeaders(): Promise<Record<string, string>> {
  const secret = await getTabletSecret()
  return secret ? { [QUICK_LOGIN_DEVICE_HEADER]: secret } : {}
}
