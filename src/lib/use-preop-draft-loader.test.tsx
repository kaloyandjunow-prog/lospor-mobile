import React from "react"
import { act } from "react-test-renderer"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const state = vi.hoisted(() => ({
  resolveCase: null as null | ((value: unknown) => void),
  rejectCase: null as null | ((error: unknown) => void),
}))

vi.mock("expo-router", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }))
vi.mock("@/lib/local-case-store", () => ({ loadLocalCaseDraft: vi.fn(async () => null) }))
vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error { status = 0 },
  caseLoadErrorKey: () => "caseLoadFailed",
  apiJson: vi.fn(() => new Promise((resolve, reject) => {
    state.resolveCase = resolve
    state.rejectCase = reject
  })),
}))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: {
    flushCase: vi.fn(async () => {}),
    outbox: { load: vi.fn(async () => null) },
    hydrateSection: vi.fn(),
    getState: vi.fn(() => ({ status: "saved" })),
  },
}))

import { usePreopDraftLoader } from "./use-preop-draft-loader"

type Values = { diagnosis: string }

function Harness({ caseLoadedRef, reset, onCaseLoaded, onCaseLoadFailed, reloadKey }: { caseLoadedRef: { current: boolean }; reset: (values: Values) => void; onCaseLoaded?: (caseId: string) => void; onCaseLoadFailed?: (caseId: string) => void; reloadKey?: number }) {
  usePreopDraftLoader<Values>({
    continueId: "case-1",
    localIdParam: undefined,
    valuesFromServerPreop: preop => ({ diagnosis: String(preop.diagnosis ?? "") }),
    buildPreopPayload: values => ({ ...values }),
    blockedMessage: () => "",
    clearLocalDraft: () => {},
    reset,
    caseIdRef: { current: null },
    caseLoadedRef,
    onCaseLoaded,
    onCaseLoadFailed,
    reloadKey,
    setCaseId: () => {},
    setPersistedPediatricRecord: () => {},
    setBlockedIssue: () => {},
    setSaveError: () => {},
    setDraftState: () => {},
    setPreopFinalizedAt: () => {},
    setPreopCaseStatus: () => {},
    tc: ((key: string) => key) as never,
  })
  return null
}

const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })

// The preop screen renders blank defaults and autosaves every change. Reopening
// a case on a slow API let that autosave run before the case arrived and write
// the blanks over the stored assessment (diagnosis and procedure lost). The
// screen now waits for this flag.
describe("reopening a case", () => {
  beforeEach(() => { state.resolveCase = null; state.rejectCase = null })

  it("marks the case loaded only once its server copy is in the form", async () => {
    const caseLoadedRef = { current: true }
    const reset = vi.fn()
    // The screen takes no typing until this fires: the load replaces every field, so earlier words were wiped.
    const onCaseLoaded = vi.fn()
    render(<Harness caseLoadedRef={caseLoadedRef} reset={reset} onCaseLoaded={onCaseLoaded} />)
    await settle()
    expect(caseLoadedRef.current).toBe(false)
    expect(onCaseLoaded).not.toHaveBeenCalled()

    state.resolveCase!({ preop: { diagnosis: "Cholelithiasis", syncRevision: 3 } })
    await settle()
    expect(reset).toHaveBeenCalledWith({ diagnosis: "Cholelithiasis" })
    expect(caseLoadedRef.current).toBe(true)
    expect(onCaseLoaded).toHaveBeenCalledWith("case-1")
    expect(onCaseLoaded.mock.invocationCallOrder[0]).toBeGreaterThan(reset.mock.invocationCallOrder[0])
  })

  it("stays not loaded when the case cannot be read, so blanks are never saved", async () => {
    const caseLoadedRef = { current: true }
    const onCaseLoaded = vi.fn()
    render(<Harness caseLoadedRef={caseLoadedRef} reset={vi.fn()} onCaseLoaded={onCaseLoaded} />)
    await settle()
    state.rejectCase!(new Error("network"))
    await settle()
    expect(caseLoadedRef.current).toBe(false)
    expect(onCaseLoaded).not.toHaveBeenCalled()
  })

  it("says so when the case cannot be read, and reads it again on a retry", async () => {
    const caseLoadedRef = { current: true }
    const onCaseLoadFailed = vi.fn()
    const onCaseLoaded = vi.fn()
    const reset = vi.fn()
    const tree = render(<Harness caseLoadedRef={caseLoadedRef} reset={reset} onCaseLoaded={onCaseLoaded} onCaseLoadFailed={onCaseLoadFailed} reloadKey={0} />)
    await settle()
    state.rejectCase!(new Error("network"))
    await settle()
    expect(onCaseLoadFailed).toHaveBeenCalledWith("case-1")
    expect(onCaseLoaded).not.toHaveBeenCalled()

    await act(async () => { tree.update(<Harness caseLoadedRef={caseLoadedRef} reset={reset} onCaseLoaded={onCaseLoaded} onCaseLoadFailed={onCaseLoadFailed} reloadKey={1} />) })
    await settle()
    state.resolveCase!({ preop: { diagnosis: "Cholelithiasis", syncRevision: 3 } })
    await settle()
    expect(onCaseLoaded).toHaveBeenCalledWith("case-1")
    expect(reset).toHaveBeenCalledWith({ diagnosis: "Cholelithiasis" })
  })
})
