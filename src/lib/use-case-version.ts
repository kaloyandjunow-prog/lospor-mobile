import { useEffect, useRef } from "react"
import { apiJson } from "@/lib/api"
import { useSingleFlightRefresh } from "@/lib/use-single-flight-refresh"

/** What `/api/cases/:id/version` answers: a few stamps, never the case itself. */
export type CaseVersion = {
  updatedAt?: string | null; status?: string | null; clinicalRevision?: number | string | null; eventRevision?: number | string | null
  preopRevision?: number | string | null; intraopRevision?: number | string | null; postopRevision?: number | string | null
}

export const CASE_VERSION_POLL_MS = 15_000

/** Looks at an open case every 15 s, and when the app comes back. */
export function useCaseVersion(caseId: string | null | undefined, onVersion: (version: CaseVersion) => void, enabled = true) {
  useSingleFlightRefresh(async () => {
    const version = await apiJson<CaseVersion>(`/api/cases/${caseId}/version`).catch(() => null)
    if (version) onVersion(version)
  }, { enabled: enabled && !!caseId, intervalMs: CASE_VERSION_POLL_MS, refreshOnForeground: true, identity: caseId ?? undefined })
}

/**
 * A screen that only shows the case reads it again when it changed on another device. `loaded` turns true once the
 * case is on the screen; the first look after that is what later ones are compared with.
 */
export function useReloadWhenCaseChanges(caseId: string | null | undefined, loaded: boolean, reload: () => void | Promise<void>) {
  const seen = useRef<string | null>(null)
  const reloadRef = useRef(reload)
  useEffect(() => { reloadRef.current = reload })
  const look = (version: CaseVersion) => {
    const stamp = JSON.stringify([version.updatedAt, version.status, version.clinicalRevision, version.eventRevision, version.preopRevision, version.intraopRevision, version.postopRevision])
    const before = seen.current
    seen.current = stamp
    if (before !== null && before !== stamp) void reloadRef.current()
  }
  const lookRef = useRef(look)
  useEffect(() => { lookRef.current = look })
  useEffect(() => {
    if (!caseId || !loaded) return
    seen.current = null
    let stopped = false
    void apiJson<CaseVersion>(`/api/cases/${caseId}/version`).then(version => { if (!stopped) lookRef.current(version) }, () => {})
    return () => { stopped = true }
  }, [caseId, loaded])
  useCaseVersion(caseId, look, loaded)
}
