import { describe, expect, it } from "vitest"
import { diagnosisFreeTextRow, diagnosisToTag, typedTagsWithoutCode } from "./preop-form-schema"
import { splitFreeText } from "./split-free-text"

describe("typed text cut at its commas (10.9.2)", () => {
  it("cuts at a comma, keeps a decimal comma, and leaves the tail for the next character", () => {
    expect(splitFreeText("a, b,c")).toEqual(["a", " b", "c"])
    expect(splitFreeText("Аспирин 0,5 g")).toEqual(["Аспирин 0,5 g"])
    expect(splitFreeText("Доза 2,")).toEqual(["Доза 2,"])
    expect(splitFreeText("Хипертония,")).toEqual(["Хипертония", ""])
    expect(splitFreeText("")).toEqual([""])
  })
})

describe("a typed diagnosis is held with no code (10.9.2)", () => {
  it("a saved diagnosis with no code is shown as typed, one with a code is not", () => {
    expect(diagnosisToTag({ label: "Хипертония" })).toEqual({ code: "Хипертония", label: "Хипертония", typed: true })
    expect(diagnosisToTag({ code: "I10", label: "Hypertension", system: "ICD-10" })).toMatchObject({ code: "I10", label: "Hypertension" })
    expect(diagnosisToTag({ code: "I10", label: "Hypertension" }).typed).toBeUndefined()
  })

  it("is saved as its text alone, and a picked one keeps its code", () => {
    const saved = typedTagsWithoutCode(
      [{ code: "Хипертония", label: "Хипертония", typed: true }, { code: "I10", label: "Hypertension" }],
      item => ({ code: item.code, label: item.label, system: "ICD-10" }),
    )
    expect(saved).toEqual([{ label: "Хипертония" }, { code: "I10", label: "Hypertension", system: "ICD-10" }])
  })

  it("the row marks only the typed ones", () => {
    const row = diagnosisFreeTextRow(key => (key === "medicationTypedMark" ? "typed" : "Add “{typed}” as written") as never)
    expect(row.typedMark).toBe("typed")
    expect(row.isTyped({ code: "x", label: "x", typed: true })).toBe(true)
    expect(row.isTyped({ code: "I10", label: "Hypertension" })).toBe(false)
  })
})
