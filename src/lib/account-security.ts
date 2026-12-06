import { passwordPolicyIssues, type PasswordPolicyIssue } from "@lospor/core/account"
import { apiFetch } from "@/lib/api"

/** A signed-in session of this account, as the API lists it (the same list the web's Account page shows). */
export type AccountSession = {
  id: string
  clientType: string
  deviceLabel: string | null
  lastSeenAt: string
  expiresAt: string
  current: boolean
}

export type PasswordChangeProblem = PasswordPolicyIssue | "MISMATCH" | "CURRENT_INCORRECT" | "REUSE_OR_CONFLICT" | "FAILED"

/** What is wrong with the entries before anything is sent: the policy first, then the two new entries. */
export function passwordChangeProblem(newPassword: string, confirmPassword: string): PasswordChangeProblem | null {
  const issue = passwordPolicyIssues(newPassword)[0]
  if (issue) return issue
  return newPassword === confirmPassword ? null : "MISMATCH"
}

/** Changes the password. The server then ends every session of the account, this one included. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<PasswordChangeProblem | null> {
  let response: Response
  try {
    response = await apiFetch("/api/user/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) })
  } catch {
    return "FAILED"
  }
  if (response.ok) return null
  return response.status === 409 ? "REUSE_OR_CONFLICT" : response.status === 400 ? "CURRENT_INCORRECT" : "FAILED"
}

export async function loadSessions(): Promise<AccountSession[]> {
  const response = await apiFetch("/api/user/sessions")
  if (!response.ok) throw new Error("sessions unavailable")
  const body = await response.json() as { sessions?: AccountSession[] }
  return body.sessions ?? []
}

/** Ends one session, or (without an id) every session but this one. */
export async function revokeSessions(sessionId?: string): Promise<boolean> {
  try {
    const response = await apiFetch(sessionId ? `/api/user/sessions/${encodeURIComponent(sessionId)}` : "/api/user/sessions", { method: "DELETE" })
    return response.ok
  } catch {
    return false
  }
}
