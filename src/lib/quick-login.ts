import { Platform } from "react-native"
import {
  DEFAULT_QUICK_LOGIN_POLICY,
  QUICK_LOGIN_FAILURE_TEXT,
  type QuickLoginFailure,
  type QuickLoginPinLength,
  type QuickLoginTabletView,
} from "@lospor/core/quick-login"
import { ApiError, apiFetch, apiUrl, clearToken, noteSessionEstablished, setToken } from "./api"
import { LOSPOR_MOBILE_CLIENT_VERSION } from "./client-version"
import { getTabletSecret, setTabletSecret, tabletHeaders } from "./tablet-secret"

export { getTabletSecret }

/**
 * Quick login on a hospital's registered tablet (2026-12-11). The tablet keeps one secret, given to it once when it
 * was registered with a code from Status; with it the login screen offers the names of the people who signed in
 * here, and each signs in with a PIN. The secret is stored like the session token (SecureStore; a localStorage shim
 * in the PWA) and only ever sent to this hospital's own server.
 */

const IS_WEB_SESSION = Platform.OS === "web"

function clientHeaders(): Record<string, string> {
  return IS_WEB_SESSION
    ? { "X-LOSPOR-Client": "pwa", "X-LOSPOR-Client-Version": LOSPOR_MOBILE_CLIENT_VERSION }
    : { "X-LOSPOR-Client": "native" }
}

const CLOSED: QuickLoginTabletView = {
  enabled: false,
  available: false,
  tabletName: null,
  pinLength: DEFAULT_QUICK_LOGIN_POLICY.pinLength,
  idleLogoutMinutes: null,
  people: [],
}

/**
 * What the server says about this device, or null when it could not be asked (offline, a server error). Callers that
 * must not mistake a dropped connection for "no tablet" -- the idle sign-out -- use this one.
 */
export async function fetchTabletViewOrNull(): Promise<QuickLoginTabletView | null> {
  try {
    const response = await fetch(apiUrl("/api/auth/quick-login"), {
      ...(IS_WEB_SESSION ? { credentials: "same-origin" as const } : {}),
      headers: { Accept: "application/json", ...await tabletHeaders() },
    })
    if (!response.ok) return null
    const body = await response.json() as Partial<QuickLoginTabletView>
    return {
      enabled: body.enabled === true,
      available: body.available === true,
      tabletName: typeof body.tabletName === "string" ? body.tabletName : null,
      pinLength: body.pinLength === 6 ? 6 : 4,
      idleLogoutMinutes: body.idleLogoutMinutes === 15 || body.idleLogoutMinutes === 30 || body.idleLogoutMinutes === 60 ? body.idleLogoutMinutes : null,
      people: Array.isArray(body.people)
        ? body.people.filter((p): p is { id: string; name: string } => !!p && typeof p.id === "string" && typeof p.name === "string")
        : [],
    }
  } catch {
    return null
  }
}

/** What this device may offer before anyone signs in. Any failure reads as "not available": the password still works. */
export async function fetchTabletView(): Promise<QuickLoginTabletView> {
  return (await fetchTabletViewOrNull()) ?? CLOSED
}

/** Register this device with the one-time code from Status. Returns the tablet's name. */
export async function pairTablet(code: string): Promise<string> {
  let response: Response
  try {
    response = await fetch(apiUrl("/api/auth/quick-login/pair"), {
      method: "POST",
      ...(IS_WEB_SESSION ? { credentials: "same-origin" as const } : {}),
      headers: { "Content-Type": "application/json", ...clientHeaders() },
      body: JSON.stringify({ code }),
    })
  } catch {
    throw new ApiError("The server is unreachable.", 0, "NETWORK")
  }
  const body = await response.json().catch(() => ({})) as { tabletSecret?: unknown; tabletName?: unknown; code?: string; error?: string }
  if (!response.ok || typeof body.tabletSecret !== "string" || typeof body.tabletName !== "string") {
    throw new ApiError(body.error ?? "Pairing failed.", response.status, body.code ?? "PAIRING_CODE_INVALID")
  }
  await setTabletSecret(body.tabletSecret)
  return body.tabletName
}

/** Stop being a registered tablet on this device (the hospital removes it for good in Status). */
export async function forgetTablet(): Promise<void> {
  await setTabletSecret(null)
}

export class QuickLoginError extends Error {
  constructor(readonly failure: QuickLoginFailure | "NETWORK" | "TOO_MANY", readonly attemptsLeft?: number) {
    super(failure)
  }
}

export function quickLoginErrorText(error: QuickLoginError, language: "bg" | "en"): string {
  if (error.failure === "NETWORK") return language === "bg" ? "Няма връзка със сървъра." : "The server is unreachable."
  if (error.failure === "TOO_MANY") return language === "bg" ? "Твърде много опити. Опитайте след малко." : "Too many attempts. Try again shortly."
  const text = QUICK_LOGIN_FAILURE_TEXT[error.failure][language]
  if (error.failure === "WRONG_PIN" && error.attemptsLeft !== undefined) {
    return language === "bg" ? `${text} ${error.attemptsLeft === 1 ? "Остава 1 опит" : `Остават ${error.attemptsLeft} опита`}.` : `${text} ${error.attemptsLeft} ${error.attemptsLeft === 1 ? "try" : "tries"} left.`
  }
  return text
}

/** Name + PIN. Opens the session the same way a password sign-in does (cookie in the PWA, token natively). */
export async function quickLoginRequest(userId: string, pin: string): Promise<void> {
  await clearToken()
  let response: Response
  try {
    response = await fetch(apiUrl("/api/auth/quick-login"), {
      method: "POST",
      ...(IS_WEB_SESSION ? { credentials: "same-origin" as const } : {}),
      headers: { "Content-Type": "application/json", ...clientHeaders(), ...await tabletHeaders() },
      body: JSON.stringify({ userId, pin }),
    })
  } catch {
    throw new QuickLoginError("NETWORK")
  }
  const body = await response.json().catch(() => ({})) as { code?: QuickLoginFailure; attemptsLeft?: number; access_token?: unknown; user?: { id?: unknown } }
  if (response.status === 429) throw new QuickLoginError("TOO_MANY")
  if (!response.ok) {
    const failure = typeof body.code === "string" && Object.hasOwn(QUICK_LOGIN_FAILURE_TEXT, body.code) ? body.code : "UNAVAILABLE"
    throw new QuickLoginError(failure, typeof body.attemptsLeft === "number" ? body.attemptsLeft : undefined)
  }
  if (IS_WEB_SESSION) {
    if (!body.user?.id) throw new ApiError("The server returned an invalid sign-in response.", 502, "AUTH_RESPONSE_INVALID")
    await noteSessionEstablished()
    return
  }
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new ApiError("The server returned an invalid sign-in response.", 502, "AUTH_RESPONSE_INVALID")
  }
  await setToken(body.access_token)
}

export type QuickLoginPinState = {
  available: boolean
  pinLength: QuickLoginPinLength
  hasPin: boolean
  locked: boolean
  passwordDue: boolean
}

export async function fetchPinState(): Promise<QuickLoginPinState | null> {
  try {
    const response = await apiFetch("/api/user/quick-login-pin")
    if (!response.ok) return null
    return await response.json() as QuickLoginPinState
  } catch {
    return null
  }
}

/** Set or change the PIN. Throws ApiError with code PASSWORD_INCORRECT, LENGTH, DIGITS, SAME_DIGIT or SEQUENCE. */
export async function savePin(pin: string, currentPassword: string): Promise<QuickLoginPinState> {
  const response = await apiFetch("/api/user/quick-login-pin", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin, currentPassword }),
  })
  const body = await response.json().catch(() => ({})) as QuickLoginPinState & { code?: string; error?: string }
  if (!response.ok) throw new ApiError(body.error ?? "PIN refused", response.status, body.code)
  return body
}

export async function deletePin(): Promise<QuickLoginPinState | null> {
  const response = await apiFetch("/api/user/quick-login-pin", { method: "DELETE" })
  if (!response.ok) return null
  return await response.json() as QuickLoginPinState
}
