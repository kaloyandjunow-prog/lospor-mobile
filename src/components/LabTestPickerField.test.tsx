import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { LabTestPickerField } from "./LabTestPickerField"

vi.mock("@expo/vector-icons/Ionicons", () => ({ default: () => null }))

function mount(test: string) {
  const onChange = vi.fn()
  const tree = render(<LabTestPickerField test={test} onChange={onChange} language="en" searchLabel="Search tests" notInListLabel="Not a test in the list" testID="row" />)
  const find = (testID: string) => tree.root.findAll(node => node.props.testID === testID)
  const one = (testID: string, prop: string) => find(testID).find(node => typeof node.props[prop] === "function")!
  return { tree, onChange, find, one }
}

describe("the test of a scanned lab row on the PWA (10.16.0)", () => {
  it("is chosen from the library by search, not typed as a name", () => {
    const { find, one, onChange } = mount("Not a real test")
    act(() => one("row-test", "onPress").props.onPress())
    act(() => one("row-test-search", "onChangeText").props.onChangeText("creat"))
    act(() => one("row-test-option-0", "onPress").props.onPress())
    expect(onChange).toHaveBeenCalledWith("Creatinine")
    expect(find("row-test-search")).toHaveLength(0)
  })

  it("marks a name the library does not have", () => {
    const { tree } = mount("Bilirubin something")
    expect(JSON.stringify(tree.toJSON())).toContain("Not a test in the list")
  })

  it("shows no warning for a library test", () => {
    const { tree } = mount("Creatinine")
    expect(JSON.stringify(tree.toJSON())).not.toContain("Not a test in the list")
  })
})
