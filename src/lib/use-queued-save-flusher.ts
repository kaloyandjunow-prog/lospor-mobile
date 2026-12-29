import { useCallback, useEffect, useRef } from "react"
import { AppState } from "react-native"
import { createBackoffPolicy } from "@lospor/core/sync"
import { getQueuedCasePatchSummary } from "./offline-case-patches"
import { autosaveManager, resetAutosaveNetworkBreaker } from "./autosave-manager"
import { getAllLocalCaseDrafts, deleteLocalCaseDraft, markLocalCaseDraftRejected } from "./local-case-store"
import { buildPreopPayload } from "./preop-payload"
import { apiFetch } from "./api"
import { isPreopFormOpen } from "./preop-open-forms"
import { useLiveRefresh } from "./use-live-refresh"
import { draftRefusalFrom } from "./draft-refusal"

export async function flushLocalCaseDrafts(): Promise<void> {
  const drafts = await getAllLocalCaseDrafts()
  for (const draft of drafts) {
    if (draft.rejected && !draft.serverCaseId) continue
    try {
      // Build the normalised payload (includes derived BMI, RCRI, Apfel, STOP-BANG)
      const preop = buildPreopPayload(draft.formValues)
      if (draft.serverCaseId) {
        // The open form saves this case and clears the draft itself; a replay
        // racing its newer save could land last with older values.
        if (isPreopFormOpen(draft.serverCaseId)) continue
        // Only what was changed on this phone goes (10.21.1), measured from the copy the form had: the whole form would
        // put back what others have changed since. A draft from before that copy was kept goes whole, as it did.
        const { confirmed } = draft
        if (confirmed) autosaveManager.hydrateSection(draft.serverCaseId, "preop", confirmed.payload, confirmed.revision)
        const outcome = await autosaveManager.saveSection(draft.serverCaseId, "preop", preop, {
          fullPayload: preop,
          force: !confirmed,
        })
        // A conflict keeps the edit queued and is asked about from there.
        if (["saved", "queued", "blocked", "conflict"].includes(outcome.result)) {
          await deleteLocalCaseDraft(draft.localId)
        }
        continue
      }
      const res = await apiFetch("/api/cases", {
        method: "POST",
        headers: { "X-Idempotency-Key": draft.localId },
        body: JSON.stringify({
          clinicalMode: draft.formValues.clinicalMode === "PEDIATRIC" ? "PEDIATRIC" : "ADULT",
          preop,
        }),
      })
      if (res.ok) {
        await deleteLocalCaseDraft(draft.localId)
      } else {
        // Resending the same payload every 15 s can never get past a refusal;
        // keep the draft, stop retrying it, and let the dashboard say why.
        const rejected = draftRefusalFrom(res.status, await res.json().catch(() => null))
        if (rejected) await markLocalCaseDraftRejected(draft, rejected)
      }
    } catch {
      // Network still offline — leave draft in store, try next cycle
    }
  }
}

export function useQueuedSaveFlusher(enabled: boolean, onChange?: (count: number) => void) {
  const reconciledRef = useRef(false)
  // Backoff while saves keep failing (5s → 15s → 60s windows); the 15s
  // useLiveRefresh tick is the scheduler and runs are skipped inside a window.
  const policyRef = useRef(createBackoffPolicy())
  const nextAllowedAtRef = useRef(0)

  // Coming back to the foreground is a fresh chance: forget the failure
  // streak so the activation-triggered flush isn't skipped by a backoff window.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        policyRef.current.reset()
        nextAllowedAtRef.current = 0
        // The network may well have changed while the app was backgrounded, so
        // the offline cooldown should not outlive the background period.
        resetAutosaveNetworkBreaker()
      }
    })
    return () => sub.remove()
  }, [])

  const flush = useCallback(async () => {
    if (!enabled) return
    if (Date.now() < nextAllowedAtRef.current) return // inside a backoff window
    if (!reconciledRef.current) reconciledRef.current = true
    // Flush local-first offline case drafts (initial creation failed while offline)
    await flushLocalCaseDrafts()
    const before = await getQueuedCasePatchSummary()
    await autosaveManager.flushAll()
    const after = await getQueuedCasePatchSummary()
    const outcome = after.count > 0 ? "failed" : before.count > 0 ? "ok" : "idle"
    const delay = policyRef.current.nextDelay(outcome)
    nextAllowedAtRef.current = outcome === "failed" ? Date.now() + delay : 0
    if (onChange) {
      const summary = await getQueuedCasePatchSummary()
      onChange(summary.count)
    }
  }, [enabled, onChange])

  useLiveRefresh(flush, { enabled, intervalMs: 15_000 })
}
