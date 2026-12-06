import React from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"

const { apiJsonMock, apiFetchMock } = vi.hoisted(() => ({ apiJsonMock: vi.fn(), apiFetchMock: vi.fn() }))
vi.mock("@/lib/api", () => ({ apiJson: apiJsonMock, apiFetch: apiFetchMock }))
vi.mock("@/lib/server-message", () => ({ refusalReason: async (response: Response) => (await response.json()).error ?? null }))
vi.mock("@/theme/shade", () => ({ useShade: () => (hex: string) => hex }))

import { CASE_NOTES_MAX, CaseNotesField } from "./CaseNotesField"

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve() })
const byId = (tree: ReturnType<typeof render>, id: string) => tree.root.find(node => node.props.testID === id && typeof node.type === "string")
const textOf = (tree: ReturnType<typeof render>, id: string) => [byId(tree, id).props.children].flat().join("")

async function mount(record: Record<string, unknown>) {
  apiJsonMock.mockResolvedValue(record)
  const tree = render(<CaseNotesField caseId="case-1" tc={key => key} />)
  await flush()
  return tree
}

describe("case notes on the PWA (timing tab)", () => {
  beforeEach(() => { vi.useFakeTimers(); apiJsonMock.mockReset(); apiFetchMock.mockReset() })
  afterEach(() => { vi.useRealTimers() })

  it("shows the saved note and saves a change a moment after typing stops, with a counter", async () => {
    apiFetchMock.mockResolvedValue(new Response("{}", { status: 200 }))
    const tree = await mount({ notes: "Difficult IV access", status: "IN_PROGRESS" })
    expect(byId(tree, "case-notes-input").props.value).toBe("Difficult IV access")
    act(() => byId(tree, "case-notes-input").props.onChangeText("Difficult IV access; US guided"))
    expect(textOf(tree, "case-notes-count")).toBe(`30/${CASE_NOTES_MAX}`)
    expect(apiFetchMock).not.toHaveBeenCalled()
    await act(async () => { vi.advanceTimersByTime(800) })
    expect(apiFetchMock).toHaveBeenCalledWith("/api/cases/case-1", { method: "PATCH", body: JSON.stringify({ notes: "Difficult IV access; US guided" }) })
  })

  it("keeps the text to the length the server keeps", async () => {
    const tree = await mount({ notes: "", status: "IN_PROGRESS" })
    act(() => byId(tree, "case-notes-input").props.onChangeText("x".repeat(CASE_NOTES_MAX + 20)))
    expect(byId(tree, "case-notes-input").props.value).toHaveLength(CASE_NOTES_MAX)
  })

  it("says why a save was refused, and keeps the text", async () => {
    apiFetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "The case is held by another clinician." }), { status: 403 }))
    const tree = await mount({ notes: "", status: "IN_PROGRESS" })
    act(() => byId(tree, "case-notes-input").props.onChangeText("note"))
    await act(async () => { vi.advanceTimersByTime(800) })
    await flush()
    expect(textOf(tree, "case-notes-error")).toBe("The case is held by another clinician.")
    expect(byId(tree, "case-notes-input").props.value).toBe("note")
  })

  it("a closed case shows its note without editing, and no box at all when it has none", async () => {
    const withNote = await mount({ notes: "Seen by ICU", status: "COMPLETE", finalizedAt: "2026-12-01T10:00:00Z" })
    expect(byId(withNote, "case-notes-input").props.editable).toBe(false)
    const without = await mount({ notes: null, status: "COMPLETE", finalizedAt: "2026-12-01T10:00:00Z" })
    expect(without.root.findAll(node => node.props.testID === "case-notes")).toHaveLength(0)
  })
})
