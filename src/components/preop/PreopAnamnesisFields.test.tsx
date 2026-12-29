import React from "react"
import { useForm } from "react-hook-form"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { CLINICAL_STRINGS } from "@/i18n/clinical-strings"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { render } from "@/test/render"
import { PreopAnamnesisFields } from "./PreopAnamnesisFields"

vi.mock("@expo/vector-icons/Ionicons", () => ({ default: () => null }))
vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "en", tc: (key: string) => key, t: (key: string) => key }) }))

const tc = (key: string) => (CLINICAL_STRINGS.en as Record<string, string>)[key] ?? key

function Harness({ shown = true }: { shown?: boolean }) {
  const { control, setValue } = useForm<PreopFormInput>({ defaultValues: { difficultAirwayHistory: null } as never })
  return <PreopAnamnesisFields control={control} setValue={setValue} tc={tc as never} allergies={null} familyAnesthesiaProblems={null}
    pediatricMode rcriSuggested={{}} stopBangBPSuggested={false} RCRI_HINT="" sex={null} smoking={null} bmi={null} ageYears={null}
    blockedErrorFor={() => undefined} scrollToSection={() => {}} shownField={field => shown && field === "difficultAirwayHistory"} />
}

const text = (tree: ReturnType<typeof render>) => JSON.stringify(tree.toJSON())

describe("the allergy field (10.18.0)", () => {
  it("offers allergens that are not medicines and what was typed, and answers the latex question with latex", () => {
    let values: () => Record<string, unknown> = () => ({})
    function Allergies() {
      const { control, setValue, getValues } = useForm<PreopFormInput>({ defaultValues: { allergies: true, allergyDetails: [], latexAllergy: null } as never })
      values = getValues as never
      return <PreopAnamnesisFields control={control} setValue={setValue} tc={tc as never} allergies familyAnesthesiaProblems={null}
        pediatricMode rcriSuggested={{}} stopBangBPSuggested={false} RCRI_HINT="" sex={null} smoking={null} bmi={null} ageYears={null}
        blockedErrorFor={() => undefined} scrollToSection={() => {}} shownField={field => field === "allergies" || field === "latexAllergy"} />
    }
    const tree = render(<Allergies />)
    const input = () => tree.root.findAll(node => typeof node.props.onChangeText === "function" && typeof node.props.onSubmitEditing === "function")[0]!
    const add = (typed: string) => { act(() => { input().props.onChangeText(typed) }); act(() => { input().props.onSubmitEditing() }) }
    add("яйца")
    expect(values().latexAllergy).toBeNull()
    add("домати")
    expect(text(tree)).toContain("домати · typed")
    expect(text(tree)).not.toContain("Eggs · typed")
    add("латекс")
    expect((values().allergyDetails as { label: string }[]).map(item => item.label)).toEqual(["Eggs", "домати", "Latex"])
    expect(values().latexAllergy).toBe(true)
    // A drug group is offered before the medicines (10.22.0).
    add("пеницилин")
    expect((values().allergyDetails as { label: string }[]).at(-1)?.label).toBe("Penicillins")
    expect(text(tree)).not.toContain("Penicillins · typed")
  })
})

describe("the anamnesis on the PWA (10.9.2)", () => {
  it("asks about a difficult airway before, with its notes only after a Yes", () => {
    const tree = render(<Harness />)
    expect(text(tree)).toContain("Difficult airway history")
    expect(text(tree)).not.toContain("Difficult airway details")
    // Yes opens the notes; pressing Yes again (or No) closes them.
    const yes = () => tree.root.findAll(node => typeof node.props.onPress === "function" && String(node.props.accessibilityLabel ?? "").startsWith("Difficult airway history: "))[0]
    act(() => { yes().props.onPress() })
    expect(text(tree)).toContain("Difficult airway details")
    act(() => { yes().props.onPress() })
    expect(text(tree)).not.toContain("Difficult airway details")
  })

  it("asks nothing the hospital's profile does not ask", () => {
    expect(text(render(<Harness shown={false} />))).not.toContain("Difficult airway history")
  })

  it("names the two history cards as the web does", () => {
    expect(CLINICAL_STRINGS.en.sectionHistory).toBe("Comorbidities")
    expect(CLINICAL_STRINGS.en.sectionAnamnesis).toBe("Anamnesis")
    expect(CLINICAL_STRINGS.bg.sectionHistory).toBe("Придружаващи заболявания")
    expect(CLINICAL_STRINGS.bg.sectionAnamnesis).toBe("Анамнеза")
    expect((CLINICAL_STRINGS.en as Record<string, string>).historySubtitle).toBeUndefined()
  })
})
