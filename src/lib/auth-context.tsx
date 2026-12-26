import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import type { AppLanguage } from "@/i18n/locale"
import {
  clearToken,
  getToken,
  getAuthenticatedAccountId,
  readStoredSession,
  type StoredSession,
  finishPendingSignOut,
  login as apiLogin,
  completeAdministratorMfa as apiCompleteAdministratorMfa,
  logout as apiLogout,
  onAuthExpired,
} from "./api"
import { setClinicalSyncOwner } from "./clinical-sync-kv"
import { quickLoginRequest } from "./quick-login"
import { setLocalCaseStoreOwner } from "./local-case-store"
import type {
  AdministratorMfaChallenge,
  AdministratorMfaCompletion,
  LoginResult,
} from "./administrator-mfa"
import type { LoginCredential } from "./login-identifier"
import { clearTabletActivity } from "./tablet-activity"

/** "unreachable": the app was opened while the server did not answer, so whether there is a session is not known yet. */
type AuthState = "loading" | "unreachable" | "unauthenticated" | "authenticated"

const SESSION_RETRY_MS = 4_000

type AuthContextValue = {
  state: AuthState
  /** The account identity that owns this session's clinical settings and local stores. */
  accountId: string | null
  login: (
    credential: LoginCredential,
    password: string,
    locale?: AppLanguage,
  ) => Promise<LoginResult>
  completeAdministratorMfa: (
    challenge: AdministratorMfaChallenge,
    code: string,
  ) => Promise<AdministratorMfaCompletion>
  finishAdministratorMfaLogin: () => Promise<void>
  /** Name + PIN on a registered tablet (2026-12-11). Throws QuickLoginError. */
  quickLogin: (userId: string, pin: string) => Promise<void>
  logout: () => Promise<void>
  /** Asks about the session again now, while the state is "unreachable". */
  retrySession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>("loading")
  const [accountId, setAccountId] = useState<string | null>(null)
  const retryRef = useRef<(() => void) | null>(null)
  const retrySession = useCallback(() => retryRef.current?.(), [])

  useEffect(() => {
    // An expired session never reaches logout(), so the device would otherwise
    // keep this account's preferences for whoever signs in next. Only the
    // preferences are dropped here, deliberately: drafts and queued patches may
    // be unsynced clinical work, and a session timing out is not a reason to
    // destroy them the way an explicit sign-out is.
    const unsubscribe = onAuthExpired(() => {
      setState("unauthenticated")
      setAccountId(null)
      setClinicalSyncOwner(null)
      setLocalCaseStoreOwner(null)
      void import("./clinical-preferences-mobile")
        .then(({ clearMobileClinicalPreferences }) => clearMobileClinicalPreferences())
        .catch(() => {})
    })
    let stopped = false
    let running = false
    let timer: ReturnType<typeof setTimeout> | undefined
    async function restore() {
      if (stopped || running) return
      running = true
      clearTimeout(timer)
      try {
        // A sign-out that never reached the server (an idle tablet that was offline) is finished first, or the still
        // valid cookie would sign the previous person straight back in.
        const session: StoredSession = await finishPendingSignOut() ? await readStoredSession() : { status: "signed-out" }
        if (stopped) return
        if (session.status === "unreachable") {
          // Nothing is cleared: the session may still be good, and is asked about again.
          setState("unreachable")
          timer = setTimeout(() => void restore(), SESSION_RETRY_MS)
          return
        }
        retryRef.current = null
        if (session.status === "signed-out") {
          // Expiry is not explicit sign-out: remove only the session and
          // per-account preferences. Drafts and queued clinical writes may be
          // unsynced and must survive until that clinician authenticates again.
          if (await getToken()) await clearToken()
          await import("./clinical-preferences-mobile")
            .then(({ clearMobileClinicalPreferences }) => clearMobileClinicalPreferences())
            .catch(() => {})
          setClinicalSyncOwner(null)
          setLocalCaseStoreOwner(null)
          setState("unauthenticated")
          setAccountId(null)
          return
        }
        setClinicalSyncOwner(session.accountId)
        setLocalCaseStoreOwner(session.accountId)
        setAccountId(session.accountId)
        setState("authenticated")
      } finally {
        running = false
      }
    }
    retryRef.current = () => void restore()
    void restore()
    return () => {
      stopped = true
      clearTimeout(timer)
      unsubscribe()
    }
  }, [])

  async function login(
    credential: LoginCredential,
    password: string,
    locale?: AppLanguage,
  ) {
    try {
      const result = await apiLogin(credential, password, locale)
      if (result.kind === "authenticated") {
        const accountId = await getAuthenticatedAccountId()
        if (!accountId) throw new Error("Could not establish the signed-in account")
        await clearTabletActivity()
        setClinicalSyncOwner(accountId)
        setLocalCaseStoreOwner(accountId)
        setAccountId(accountId)
        setState("authenticated")
      }
      return result
    } catch (error) {
      // Includes the stable CLINICAL_APP_FORBIDDEN response used by
      // RESEARCH_ONLY deployments. A rejected clinical-app login must never
      // leave a usable bearer token behind.
      await clearToken().catch(() => {})
      setAccountId(null)
      setState("unauthenticated")
      throw error
    }
  }

  async function quickLogin(userId: string, pin: string) {
    try {
      await quickLoginRequest(userId, pin)
      const accountId = await getAuthenticatedAccountId()
      if (!accountId) throw new Error("Could not establish the signed-in account")
      await clearTabletActivity()
      setClinicalSyncOwner(accountId)
      setLocalCaseStoreOwner(accountId)
      setAccountId(accountId)
      setState("authenticated")
    } catch (error) {
      await clearToken().catch(() => {})
      setAccountId(null)
      setState("unauthenticated")
      throw error
    }
  }

  async function completeAdministratorMfa(
    challenge: AdministratorMfaChallenge,
    code: string,
  ) {
    return apiCompleteAdministratorMfa(challenge, code)
  }

  async function finishAdministratorMfaLogin() {
    const accountId = await getAuthenticatedAccountId()
    if (!accountId) throw new Error("Could not establish the signed-in account")
    await clearTabletActivity()
    setClinicalSyncOwner(accountId)
    setLocalCaseStoreOwner(accountId)
    setAccountId(accountId)
    setState("authenticated")
  }

  async function logout() {
    await apiLogout()
    setClinicalSyncOwner(null)
    setLocalCaseStoreOwner(null)
    setAccountId(null)
    // Native apiLogout clears the token even when its best-effort revocation is
    // offline. PWA apiLogout throws unless the server confirms cookie expiry;
    // in that case this line is intentionally not reached and the UI must not
    // pretend that the HttpOnly session disappeared.
    setState("unauthenticated")
  }

  return (
    <AuthContext.Provider value={{
      state,
      accountId,
      login,
      completeAdministratorMfa,
      finishAdministratorMfaLogin,
      quickLogin,
      logout,
      retrySession,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
  return ctx
}
