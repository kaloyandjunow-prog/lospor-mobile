import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import { contextLinkSuggestions } from "@lospor/core/intraop-suggestions"
import { DEFAULT_INTRAOP_AUTOMATION } from "@lospor/core/intraop-automation"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ tc: (key: string) => key, language: "en", shade: (hex: string) => hex }) }))
vi.mock("@/theme/shade", () => ({ useShade: () => (hex: string) => hex }))
vi.mock("./Sheet", () => ({ Sheet: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock("@/components/TimeWheel", () => ({ TimeWheelField: () => null }))

import { pressByText, queryByText, render } from "@/test/render"
import { ContextLinkSheet } from "./ContextLinkSheet"

const NOW = "2026-12-19T09:30:00.000Z"
const airwayLink = (startedAt: string | null) => {
  const items = contextLinkSuggestions(
    [{ id: "aw1", ts: "2026-12-19T09:20:00.000Z", type: "clinical_event", label: "Intubated" }],
    { settings: DEFAULT_INTRAOP_AUTOMATION, techniques: [], startedAt, timeZone: "Europe/Sofia", now: NOW },
  )
  const link = items.find(item => item.kind === "airway")
  if (!link) throw new Error("no airway link")
  return link
}

const firstSedation = (): string => {
  const choice = airwayLink(null).techniqueChoices.find(item => item.value.startsWith("SEDATION_"))
  if (!choice) throw new Error("no sedation choice")
  return choice.label
}

function renderSheet(startedAt: string | null) {
  const applyOps = vi.fn(async () => {})
  const onClose = vi.fn()
  const link = airwayLink(startedAt)
  const entry = { key: link.key, suggestion: { item: { type: "context", link } } } as never
  const tree = render(<ContextLinkSheet entry={entry} attention={{ applyOps, resolve: vi.fn() } as never} sheets={{ nowIso: () => NOW }} onClose={onClose} />)
  return { tree, applyOps, onClose }
}

describe("ContextLinkSheet: an airway without a technique", () => {
  it("records the technique when the anaesthesia start is documented", async () => {
    const { tree, applyOps, onClose } = renderSheet("2026-12-19T09:00:00.000Z")
    await act(async () => { pressByText(tree, "contextSedation") })
    await act(async () => { pressByText(tree, firstSedation()) })
    expect(applyOps).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalled()
  })

  it("asks for the time instead of doing nothing when the anaesthesia start is not documented", async () => {
    const { tree, applyOps } = renderSheet(null)
    await act(async () => { pressByText(tree, "contextSedation") })
    await act(async () => { pressByText(tree, firstSedation()) })
    expect(applyOps).not.toHaveBeenCalled()
    expect(queryByText(tree, "contextConfirmTimeAndSave")).not.toBeNull()
    expect(applyOps).not.toHaveBeenCalled()
    await act(async () => { pressByText(tree, "contextConfirmTimeAndSave") })
    expect(applyOps).toHaveBeenCalledTimes(1)
  })
})
