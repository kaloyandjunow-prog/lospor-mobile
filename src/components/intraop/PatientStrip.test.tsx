import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ tc: (key: string) => key, language: "en" }) }))
import { render } from "@/test/render"
import { PatientStrip } from "./PatientStrip"

type Preop = Parameters<typeof PatientStrip>[0]["preop"]
const text = (preop: unknown) => {
  const tree = render(<PatientStrip preop={preop as Preop} />)
  return tree.root.findAll(node => String(node.type) === "Text").map(node => String(node.props.children)).join(" | ")
}

describe("the patient strip over the timeline (10.18.0)", () => {
  it("puts the allergy first, then age, weight and ASA", () => {
    expect(text({ clinicalMode: "ADULT", age: 67, weight: 82, asaScore: "III", allergies: true })).toBe("⚠ allergiesTitle | 67 y · 82 kg · ASA III")
  })
  it("gives a child's age in its own unit and leaves out what is not known", () => {
    expect(text({ clinicalMode: "PEDIATRIC", ageValue: 8, ageUnit: "MONTHS", weight: 8 })).toBe("8 mo · 8 kg")
  })
  it("takes no space when there is nothing to say", () => {
    expect(text({ clinicalMode: "ADULT" })).toBe("")
  })
})

describe("whose record this is", () => {
  it("names the case and the operation where the header does not", () => {
    const tree = render(<PatientStrip preop={{ clinicalMode: "ADULT" } as unknown as Preop} caseCode="12/2026" procedure="Appendicectomy" />)
    expect(JSON.stringify(tree.toJSON())).toContain("12/2026 · Appendicectomy")
  })
})
