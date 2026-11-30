import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { useForm, useWatch } from "react-hook-form"
import { render } from "@/test/render"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { preopFormSchema } from "@/lib/preop-form-schema"
import { PediatricRiskAndCalculators } from "./PediatricRiskAndCalculators"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "en", tc: (key: string) => key }) }))

function Harness() {
  const { control, setValue } = useForm<PreopFormInput>({ defaultValues: { clinicalMode: "PEDIATRIC", coldsApplicable: false } as never })
  const [applicable, onset] = useWatch({ control, name: ["coldsApplicable", "coldsOnset"] })
  return <>
    {React.createElement("Probe", { testID: "probe", applicable, onset: onset ?? "none" })}
    <PediatricRiskAndCalculators control={control} setValue={setValue} tc={(key: string) => key as never} language="en" />
  </>
}

const find = (tree: ReturnType<typeof render>, testID: string) => tree.root.find(node => node.props.testID === testID && typeof node.props.onPress === "function")
const probe = (tree: ReturnType<typeof render>) => tree.root.find(node => node.props.testID === "probe").props

describe("COLDS on the PWA (10.9.2)", () => {
  it("is switched on by a whole card, and its answers are pills", () => {
    const tree = render(<Harness />)
    const card = find(tree, "colds-applicable")
    expect(card.props.accessibilityRole).toBe("switch")
    act(() => { card.props.onPress() })
    expect(probe(tree).applicable).toBe(true)
  })

  it("a second press on the chosen pill clears the answer to no answer, which the form accepts", () => {
    const tree = render(<Harness />)
    act(() => { find(tree, "colds-applicable").props.onPress() })
    expect(find(tree, "colds-coldsOnset-TWO_TO_4_WEEKS").props.accessibilityRole).toBe("radio")
    act(() => { find(tree, "colds-coldsOnset-TWO_TO_4_WEEKS").props.onPress() })
    expect(probe(tree).onset).toBe("TWO_TO_4_WEEKS")
    expect(find(tree, "colds-coldsOnset-TWO_TO_4_WEEKS").props.accessibilityState).toEqual({ checked: true })
    act(() => { find(tree, "colds-coldsOnset-LESS_THAN_2_WEEKS").props.onPress() })
    expect(probe(tree).onset).toBe("LESS_THAN_2_WEEKS")
    act(() => { find(tree, "colds-coldsOnset-LESS_THAN_2_WEEKS").props.onPress() })
    expect(probe(tree).onset).toBe("none")
    // No answer is what the form accepts; an empty text is what it refused.
    expect(preopFormSchema.shape.coldsOnset.safeParse(undefined).success).toBe(true)
    expect(preopFormSchema.shape.coldsOnset.safeParse("").success).toBe(false)
  })
})
