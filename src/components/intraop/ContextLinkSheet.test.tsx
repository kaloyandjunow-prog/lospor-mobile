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

const MAN = { clinicalMode: "ADULT" as const, ageYears: 40, weightKg: 80, heightCm: 178, sex: "MALE" }
const inductionLink = () => contextLinkSuggestions(
  [{ id: "prop", ts: "2026-12-19T09:20:00.000Z", type: "drug", name: "Propofol", dose: "160", unit: "mg", category: "Induction" }],
  { settings: DEFAULT_INTRAOP_AUTOMATION, techniques: [], startedAt: "2026-12-19T09:00:00.000Z", timeZone: "Europe/Sofia", airwayPatient: MAN, now: NOW },
).find(item => item.kind === "induction")!
type Ops = { add: { intraopPatch?: Record<string, unknown> }[] }
const tubeOf = (applyOps: { mock: { calls: unknown[][] } }) =>
  (applyOps.mock.calls[0]![0] as Ops).add.map(event => event.intraopPatch).find(patch => patch?.airwayDeviceEntries)!

describe("ContextLinkSheet: the tube's size", () => {
  const open = async () => {
    const applyOps = vi.fn(async (_ops: unknown) => {})
    const item = inductionLink()
    const tree = render(<ContextLinkSheet entry={{ key: item.key, suggestion: { item: { type: "context", link: item } } } as never} attention={{ applyOps, resolve: vi.fn() } as never} sheets={{ nowIso: () => NOW }} onClose={vi.fn()} />)
    await act(async () => { pressByText(tree, "contextGeneral") })
    await act(async () => { pressByText(tree, item.techniqueChoices.find(choice => choice.value.startsWith("GENERAL_"))!.label) })
    await act(async () => { pressByText(tree, "contextYes") })
    return { tree, applyOps }
  }
  it("records the tube with its suggested size and cuff in one tap", async () => {
    const { tree, applyOps } = await open()
    await act(async () => { pressByText(tree, "8.0 cuffed") })
    expect(tubeOf(applyOps)).toMatchObject({ oralTubeSize: 8, oralCuffed: true })
  })
  it("records no size when only the tube is chosen", async () => {
    const { tree, applyOps } = await open()
    await act(async () => { pressByText(tree, "Oral ETT") })
    expect(tubeOf(applyOps).oralTubeSize ?? null).toBeNull()
  })
})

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
