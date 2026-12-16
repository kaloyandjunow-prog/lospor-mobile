import React from "react"
import { Text } from "react-native"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"
import { AppModal } from "./AppModal"

let inset = 0
vi.mock("@/lib/keyboard-inset", () => ({ useKeyboardInset: () => inset }))
vi.mock("@/lib/back-layers", () => ({ useBackLayer: () => {} }))

let mounts = 0
function Field() {
  React.useEffect(() => { mounts += 1 }, [])
  return <Text>field</Text>
}

describe("a popup when the on-screen keyboard opens (10.16)", () => {
  it("keeps what it shows mounted, so the field being typed in keeps its focus", () => {
    const tree = render(<AppModal visible transparent><Field /></AppModal>)
    expect(mounts).toBe(1)
    inset = 330
    act(() => tree.update(<AppModal visible transparent><Field /></AppModal>))
    expect(mounts).toBe(1)
    expect(JSON.stringify(tree.toJSON())).toContain('"paddingBottom":330')
  })
})
