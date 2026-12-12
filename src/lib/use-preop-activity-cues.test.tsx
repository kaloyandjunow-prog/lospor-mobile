import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const reported = vi.hoisted(() => [] as Array<string | null>)
const pulled = vi.hoisted(() => [] as Array<{ caseId: string | null | undefined; enabled: boolean }>)
vi.mock("react-native", () => ({ Pressable: "Pressable", Text: "Text", View: "View" }))
vi.mock("@/components/CasePresenceBanner", () => ({ CasePresenceBanner: () => null }))
vi.mock("@/lib/case-activity-store", () => ({ useReportCaseSection: (caseId: string | null) => { reported.push(caseId) } }))
vi.mock("@/lib/use-live-section-pull", () => ({
  useLiveSectionPull: (caseId: string | null | undefined, _part: string, _form: unknown, enabled: boolean) => { pulled.push({ caseId, enabled }) },
}))
vi.mock("@/theme/colors", () => ({ colors: {} }))
vi.mock("@/lib/preop-payload", () => ({ buildPreopPayload: (v: unknown) => v }))
vi.mock("@/lib/preop-server-values", () => ({ valuesFromServerPreop: (v: unknown) => v }))

import { usePreopActivityCues } from "./use-preop-activity-cues"

function Probe(props: { caseId: string | null; loadedCase?: string | null; out: { locked?: boolean } }) {
  const form = { getValues: () => ({}), setValue: () => {} }
  props.out.locked = usePreopActivityCues({ caseId: props.caseId, loadedCase: props.loadedCase, section: null, form }).formLocked
  return null
}

describe("the preop editing cues", () => {
  it("cover a case this screen created, without locking the form for a load that never happens", async () => {
    const out: { locked?: boolean } = {}
    await act(async () => { render(<Probe caseId="created-1" loadedCase={null} out={out} />) })
    expect(out.locked).toBe(false)
    expect(reported).toContain("created-1")
    expect(pulled.at(-1)).toEqual({ caseId: "created-1", enabled: true })
  })

  it("keep the form locked until a reopened case has loaded", async () => {
    const out: { locked?: boolean } = {}
    await act(async () => { render(<Probe caseId="reopened-1" loadedCase="reopened-1" out={out} />) })
    expect(out.locked).toBe(true)
    expect(pulled.at(-1)).toEqual({ caseId: "reopened-1", enabled: false })
  })
})
