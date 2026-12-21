import { deflateRawSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { patientQuestionnaireFlatKeys } from "@lospor/core/patient-questionnaire"
import { applyQuestionnaireFill, readQuestionnaireQr } from "./questionnaire-scan"

/** The code the page shows, made the way it makes it. */
const pageCode = (json: object) => `LOSPORQ1D:${deflateRawSync(Buffer.from(JSON.stringify(json))).toString("base64url")}`
const marks = (set: Record<string, string>) => patientQuestionnaireFlatKeys("ADULT").map(key => set[key] ?? ".").join("")

function fakeForm(values: Record<string, unknown>) {
  return {
    values,
    getValues: (name: string) => values[name],
    setValue: (name: string, value: unknown) => { values[name] = value },
  }
}

describe("reading the questionnaire's code (10.17.0)", () => {
  it("inflates and reads a compressed code, Cyrillic included", async () => {
    const read = await readQuestionnaireQr(pageCode({ v: 1, c: 1, p: "A", q: marks({ BASE_SMOKING: "Y" }), m: "Еутирокс 50", a: 40 }))
    expect(read.ok).toBe(true)
    if (read.ok) {
      expect(read.fill.fields).toEqual({ smoking: true })
      expect(read.fill.medications).toEqual(["Еутирокс 50"])
      expect(read.fill.age).toBe(40)
    }
  })

  it("tells a code that is not ours from one it cannot read", async () => {
    expect(await readQuestionnaireQr("https://lospor.org")).toEqual({ ok: false, reason: "not-ours" })
    expect(await readQuestionnaireQr("LOSPORQ1D:AAAA")).toEqual({ ok: false, reason: "unreadable" })
    expect(await readQuestionnaireQr(`LOSPORQ1J:${Buffer.from(JSON.stringify({ v: 1, c: 9, p: "A" })).toString("base64url")}`)).toEqual({ ok: false, reason: "unreadable" })
  })
})

describe("writing a scan into the form", () => {
  it("writes every answer, adds to the lists, and keeps the form's own height and weight", async () => {
    const read = await readQuestionnaireQr(pageCode({
      v: 1, c: 1, p: "A", h: 170, w: 72.4,
      q: marks({ BASE_ALLERGIES: "Y", BASE_LATEX_ALLERGY: "N", A7_VTE_HISTORY: "Y", A7_DVT: "Y" }),
      x: { BASE_ALLERGIES_DETAIL: "penicillin, Aspirin" }, i: ["J45", "OTHER"], o: "Подагра", m: "Concor 5, aspirin",
    }))
    if (!read.ok) throw new Error("not read")
    const form = fakeForm({
      heightCm: 168, weightKg: null,
      preopAnswers: [{ stableKey: "A7_VTE_HISTORY", state: "NO", optionKey: "NO" }, { stableKey: "S3_DARK_URINE", state: "NO", optionKey: "NO" }],
      comorbidities: [{ code: "J45", label: "Астма" }],
      currentMedications: [{ label: "Aspirin" }],
      allergyDetails: [],
    })
    const { written, kept } = applyQuestionnaireFill(read.fill, form, "bg")
    expect(written).toBeGreaterThan(0)
    expect(kept).toEqual([])
    expect(form.values.allergies).toBe(true)
    expect(form.values.latexAllergy).toBe(false)
    // The scan's answer replaces the form's; an answer the scan does not hold stays.
    expect(form.values.preopAnswers).toEqual([
      { stableKey: "A7_VTE_HISTORY", state: "YES", optionKey: "YES" },
      { stableKey: "S3_DARK_URINE", state: "NO", optionKey: "NO" },
      { stableKey: "A7_DVT", state: "YES", optionKey: "YES" },
    ])
    expect(form.values.comorbidities).toEqual([{ code: "J45", label: "Астма" }, { label: "Подагра" }])
    expect(form.values.currentMedications).toEqual([{ label: "Aspirin" }, { label: "Concor 5" }])
    expect(form.values.allergyDetails).toEqual([{ label: "penicillin" }, { label: "Aspirin" }])
    expect(form.values.heightCm).toBe(168)
    expect(form.values.weightKg).toBe(72.4)
  })

  it("never lets the patient's No take back a recorded Yes, and says which ones", async () => {
    const read = await readQuestionnaireQr(pageCode({
      v: 1, c: 1, p: "A", q: marks({ BASE_ALLERGIES: "N", BASE_LATEX_ALLERGY: "N", BASE_SMOKING: "N", A7_VTE_HISTORY: "N", S3_DARK_URINE: "N" }),
    }))
    if (!read.ok) throw new Error("not read")
    const form = fakeForm({
      allergies: true, allergyDetails: [{ label: "Penicillin" }], latexAllergy: null, smoking: false,
      preopAnswers: [{ stableKey: "A7_VTE_HISTORY", state: "YES", optionKey: "YES" }],
    })
    const { written, kept } = applyQuestionnaireFill(read.fill, form, "bg")
    expect(form.values.allergies).toBe(true)
    expect(form.values.allergyDetails).toEqual([{ label: "Penicillin" }])
    expect(form.values.latexAllergy).toBe(false)
    expect(form.values.preopAnswers).toEqual([
      { stableKey: "A7_VTE_HISTORY", state: "YES", optionKey: "YES" },
      { stableKey: "S3_DARK_URINE", state: "NO", optionKey: "NO" },
    ])
    expect(kept).toEqual(["BASE_ALLERGIES", "A7_VTE_HISTORY"])
    expect(written).toBe(3)
  })

  it("records a coded illness in the reader's language", async () => {
    const read = await readQuestionnaireQr(pageCode({ v: 1, c: 1, p: "A", q: "", i: ["N18"] }))
    if (!read.ok) throw new Error("not read")
    const form = fakeForm({ comorbidities: [] })
    applyQuestionnaireFill(read.fill, form, "en")
    expect(form.values.comorbidities).toEqual([{ code: "N18", sub: "N18", label: "Chronic kidney disease", system: "ICD-10", labelEn: "Chronic kidney disease", labelBg: "Хронично бъбречно заболяване" }])
  })
})
