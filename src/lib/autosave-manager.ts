import {
  createAutosaveManager,
  eventIdempotencyKey,
  IDEMPOTENCY_HEADER,
  OPERATION_ID_HEADER,
  MADE_AT_HEADER,
  SOURCE_HEADER,
  buildSectionRevisionHeaders,
  isTransientNetworkError,
  readBlockedSaveIssue,
  serverVersionRevision,
  type CasePatchOutcome,
  type EventMutation,
  type KVAdapter,
  type PatchFailure,
  type SectionRevision,
} from "@lospor/core/sync"

import { ApiError, apiFetch } from "./api"
import { clinicalSyncKv } from "./clinical-sync-kv"
import { readPreopAnswerRefusal } from "./preop-answer-refusal"
import { handleConflict } from "./section-conflict-store"

const kv: KVAdapter = clinicalSyncKv

/**
 * How long a save waits for the server before giving up and queueing.
 *
 * Briefly lowered to 3 s on the theory that falling back to the durable queue
 * faster was strictly better. It is not: a healthy save over mobile data
 * regularly takes longer than 3 s, so the abort was classified as a network
 * failure, tripped the offline circuit breaker, and the app announced "Offline"
 * while it was online and saving fine. Telling a clinician their work is not
 * reaching the server, when it is, is worse than waiting a few more seconds.
 *
 * The circuit breaker below is what stops this being paid repeatedly: the full
 * wait happens once, then saves queue immediately until the cooldown expires.
 */
const AUTOSAVE_NETWORK_TIMEOUT_MS = 8_000

/**
 * How long autosave stops attempting the network after a failure.
 *
 * Deliberately shorter than the 15 s queued-save flush interval, so every flush
 * cycle still gets one real attempt and a recovered network is picked up on the
 * next tick rather than being locked out.
 */
const NETWORK_COOLDOWN_MS = 10_000

/**
 * Autosave used to spend the full timeout on every save while the API was
 * unreachable, and intraop writes serialise per case — so one unreachable save
 * stalled everything queued behind it, and the delay was paid again for the
 * next save, and the next. The screen froze for seconds at a time while the
 * answer ("we are offline") was already known.
 *
 * After a network failure, saves now go straight to the durable outbox without
 * touching the network until the cooldown expires. This is safe precisely
 * because the outbox exists: a save that never reaches the network is queued
 * and retried, not lost.
 */
let networkDownUntil = 0

function networkIsDown(): boolean {
  return Date.now() < networkDownUntil
}

function tripNetworkBreaker(): void {
  networkDownUntil = Date.now() + NETWORK_COOLDOWN_MS
}

/** Returning to the foreground is a fresh chance — forget the cooldown. */
export function resetAutosaveNetworkBreaker(): void {
  networkDownUntil = 0
}

/** Diagnostics: whether autosave is currently skipping the network, and until when. */
export function autosaveNetworkState(): { down: boolean; downUntil: number } {
  return { down: networkIsDown(), downUntil: networkDownUntil }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError"
}

async function autosaveFetch(path: string, init: RequestInit): Promise<Response> {
  if (networkIsDown()) {
    throw new ApiError("Offline — save queued", 0, "NETWORK")
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AUTOSAVE_NETWORK_TIMEOUT_MS)
  try {
    const response = await apiFetch(path, { ...init, signal: controller.signal })
    // The server answered — even a 4xx/5xx proves the network is up.
    resetAutosaveNetworkBreaker()
    return response
  } catch (error) {
    if (isAbortError(error)) {
      tripNetworkBreaker()
      throw new ApiError("Network request timed out", 0, "NETWORK")
    }
    if (error instanceof TypeError || (error instanceof ApiError && error.code === "NETWORK")) {
      tripNetworkBreaker()
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Whether an error is a network hiccup at all is core's `isTransientNetworkError`,
 * shared with web. In practice `autosaveFetch` above already converts an
 * aborted request into an `ApiError` coded "NETWORK" before it reaches here,
 * but the shared check stays as the outer guard so this agrees with web even
 * for a failure that reaches this function some other way.
 */
export function classifyPatchError(error: unknown): PatchFailure {
  if (isTransientNetworkError(error)) return { kind: "network" }
  if (error instanceof ApiError) {
    if (error.code === "NETWORK") return { kind: "network" }
    const version = error.serverVersion
    return {
      kind: "http",
      status: error.status,
      blocked: readBlockedSaveIssue(error.details) ?? readPreopAnswerRefusal(error.details) ?? undefined,
      message: error.message,
      serverRevision: typeof version?.revision === "number" ? version.revision : undefined,
      serverUpdatedAt: typeof version?.updatedAt === "string" ? version.updatedAt : undefined,
    }
  }
  return { kind: "other" }
}

/**
 * The server answered "no" (a 4xx other than timeout or rate limit), as opposed
 * to the network being away. A screen must not show such a save as "Saved
 * locally -- syncs when online": it will not sync by waiting.
 */
export function isServerRefusal(failure: PatchFailure | undefined): boolean {
  return failure?.kind === "http"
    && failure.status >= 400 && failure.status < 500
    && failure.status !== 408 && failure.status !== 429
}

function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError
    || isAbortError(error)
    || (error instanceof ApiError && error.code === "NETWORK")
}

/** The server refused an entry by a timeline rule (10.9.0): who listens says so to the clinician. */
export type EventRefusal = {
  caseId: string
  eventId: string
  code: string | null
  /** What was refused: a new entry, an edit to one the server holds, or a batch of changes. */
  kind: "add" | "edit" | "batch"
}
const refusalListeners = new Set<(refusal: EventRefusal) => void>()

function noteRefusal(caseId: string, eventId: string, status: number, body: unknown, kind: EventRefusal["kind"]): void {
  if (status !== 400) return
  const code = body && typeof body === "object" && typeof (body as { code?: unknown }).code === "string" ? (body as { code: string }).code : null
  for (const listener of refusalListeners) {
    try { listener({ caseId, eventId, code, kind }) } catch { /* the dialog cannot break saving */ }
  }
}

export function onEventRefused(listener: (refusal: EventRefusal) => void): () => void {
  refusalListeners.add(listener)
  return () => { refusalListeners.delete(listener) }
}

async function mutationRequest(operation: EventMutation, revision: SectionRevision) {
  const batch = operation.kind === "event.batch"
  const headers: Record<string, string> = {
    [SOURCE_HEADER]: "mobile",
    [OPERATION_ID_HEADER]: operation.operationId,
    // When the change was made, so the last one made wins across devices (9.13.0).
    [MADE_AT_HEADER]: operation.queuedAt,
    ...buildSectionRevisionHeaders("intraop", revision),
  }
  const response = await autosaveFetch(
    batch
      ? `/api/cases/${operation.caseId}/events/batch`
      : `/api/cases/${operation.caseId}/events/${encodeURIComponent(operation.eventId)}`,
    {
      method: batch ? "POST" : operation.kind === "event.delete" ? "DELETE" : "PUT",
      headers,
      body: batch
        ? JSON.stringify(operation.ops)
        : operation.kind === "event.upsert" ? JSON.stringify(operation.event) : undefined,
    },
  )
  const body = await response.json().catch(() => ({})) as {
    intraopRevision?: unknown
    intraopUpdatedAt?: unknown
    serverVersion?: { revision?: unknown; updatedAt?: unknown }
  }
  noteRefusal(operation.caseId, operation.eventId, response.status, body, operation.kind === "event.batch" ? "batch" : "edit")
  const acknowledged =
    typeof body.intraopRevision === "number" ? body.intraopRevision :
    typeof body.intraopUpdatedAt === "string" ? body.intraopUpdatedAt :
    undefined
  const serverRevision = serverVersionRevision(body) ?? undefined
  return { ok: response.ok, status: response.status, revision: acknowledged, serverRevision }
}

const manager = createAutosaveManager({
  outbox: {
    kv,
    sendPatch: async (caseId, section, payload, revision) => {
      const sectionPayload = payload as Record<string, unknown>
      const clinicalMode = section === "preop"
        && (sectionPayload.clinicalMode === "ADULT" || sectionPayload.clinicalMode === "PEDIATRIC")
        ? sectionPayload.clinicalMode
        : undefined
      const response = await autosaveFetch(`/api/cases/${caseId}`, {
        method: "PATCH",
        headers: buildSectionRevisionHeaders(section, revision),
        body: JSON.stringify({
          ...(clinicalMode ? { clinicalMode } : {}),
          [section]: sectionPayload,
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        const typed = body as { error?: string; serverVersion?: Record<string, unknown> }
        throw new ApiError(
          typed.error ?? "Save failed",
          response.status,
          typeof (body as { code?: unknown }).code === "string" ? (body as { code: string }).code : undefined,
          typed.serverVersion,
          body as Record<string, unknown>,
        )
      }
      return body
    },
    classifyError: classifyPatchError,
    // Changed on another device meanwhile (10.21.1): looked at field by field, no longer written over.
    shouldRetryConflict: ({ baseUpdatedAt }) => baseUpdatedAt == null,
  },
  pendingEvents: {
    kv,
    postEvent: async (caseId, event, revision) => {
      const response = await autosaveFetch(`/api/cases/${caseId}/events`, {
        method: "POST",
        headers: {
          [IDEMPOTENCY_HEADER]: eventIdempotencyKey(caseId, String(event.id)),
          [SOURCE_HEADER]: "mobile",
          ...(typeof event.recordedAt === "string" ? { [MADE_AT_HEADER]: event.recordedAt } : {}),
          ...buildSectionRevisionHeaders("intraop", revision),
        },
        body: JSON.stringify(event),
      })
      const body = await response.json().catch(() => ({})) as {
        intraopRevision?: unknown
        intraopUpdatedAt?: unknown
        serverVersion?: { revision?: unknown; updatedAt?: unknown }
      }
      noteRefusal(caseId, String(event.id ?? ""), response.status, body, "add")
      return {
        ok: response.ok,
        status: response.status,
        revision:
          typeof body.intraopRevision === "number" ? body.intraopRevision :
          typeof body.intraopUpdatedAt === "string" ? body.intraopUpdatedAt :
          null,
        serverRevision: serverVersionRevision(body) ?? undefined,
      }
    },
    isNetworkError,
  },
  eventMutations: {
    kv,
    send: mutationRequest,
    isNetworkError,
  },
  onConflict: info => { void handleConflict(info) },
})

export const autosaveManager = {
  ...manager,
  /** A save that meets another device's change is answered once that is settled, with its question if there is one. */
  async saveSection(...args: Parameters<typeof manager.saveSection>): Promise<CasePatchOutcome> {
    const outcome = await manager.saveSection(...args)
    if (outcome.result !== "conflict" || !outcome.conflict) return outcome
    return await handleConflict({ caseId: args[0], section: args[1], ...outcome.conflict }) ?? outcome
  },
}
