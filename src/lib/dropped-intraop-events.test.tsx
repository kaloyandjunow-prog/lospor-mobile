import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

const dropped = [
  { caseId: "c1", status: 412, droppedAt: "2026-12-28T10:05:00Z", event: { id: "e1", type: "vital", ts: "2026-12-28T10:00:00Z", heartRate: 80 } },
  { caseId: "c1", status: 403, droppedAt: "2026-12-28T10:06:00Z", event: { id: "e2", type: "drug", ts: "2026-12-28T10:01:00Z", name: "Fentanyl" } },
]
vi.mock("expo-router", () => ({ Stack: { Screen: () => null } }))
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }))
vi.mock("@/lib/notify", () => ({ confirmAction: vi.fn(), notify: vi.fn() }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ t: (key: string) => key, language: "bg" }) }))
vi.mock("@/lib/pending-intraop-events", () => ({ getDroppedIntraopEvents: async () => dropped, clearDroppedIntraopEvents: vi.fn() }))
vi.mock("@/lib/api", () => ({ apiJson: async () => ({ caseCode: "12/2026" }) }))

import { render } from "@/test/render"
import DroppedEventsScreen from "../../app/(app)/dropped-events"

describe("the list of refused entries", () => {
  it("says in words what each was, why it was refused and in which case", async () => {
    const tree = render(<DroppedEventsScreen />)
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() })
    const shown = JSON.stringify(tree.toJSON())
    expect(shown).toContain("12/2026")
    expect(shown).toContain("по-късна промяна")
    expect(shown).toContain("не е разрешено за този профил")
    expect(shown).not.toMatch(/HTTP|"vital/)
  })
})
