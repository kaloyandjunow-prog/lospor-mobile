import { act, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer"
import { Platform } from "react-native"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))

import { LabPhotoCrop } from "./LabPhotoCrop"
import { START_FRAME, type CropFrame } from "@/lib/crop-frame"
import { renderWithPreferences } from "./intraop/fluid-sheet-test-fixtures"

const text = (tree: ReactTestRenderer) => tree.root.findAll(n => String(n.type) === "Text")
  .map(n => n.children.filter(c => typeof c === "string").join("")).join(" | ")
const host = (tree: ReactTestRenderer, id: string): ReactTestInstance =>
  tree.root.find(n => typeof n.type === "string" && n.props.testID === id)

function open(props: Partial<Parameters<typeof LabPhotoCrop>[0]> = {}) {
  const onSend = vi.fn<(frame: CropFrame) => void>()
  const tree = renderWithPreferences(
    <LabPhotoCrop uri="blob:photo" taken sending={false} error={null} onSend={onSend} onReplace={() => {}} onClose={() => {}} {...props} />,
  )
  // A 3000 x 4000 photo in 300 x 600 of room is shown at 300 x 400.
  act(() => host(tree, "lab-crop-room").props.onLayout({ nativeEvent: { layout: { width: 300, height: 600 } } }))
  return { tree, onSend }
}

describe("framing a lab photo on the phone", () => {
  beforeEach(() => { (Platform as { OS: string }).OS = "web" })
  afterEach(() => { (Platform as { OS: string }).OS = "ios" })

  it("shows the whole photo and sends the frame as it was dragged", () => {
    const { tree, onSend } = open()
    const surface = host(tree, "lab-crop-surface")
    expect(surface.props.style[0]).toMatchObject({ width: 300, height: 400 })
    const top = START_FRAME.y * 400
    act(() => surface.props.onResponderGrant({ nativeEvent: { locationX: 150, locationY: top, pageX: 200, pageY: 300 } }))
    act(() => host(tree, "lab-crop-surface").props.onResponderMove({ nativeEvent: { pageX: 200, pageY: 380 } }))
    act(() => host(tree, "lab-crop-surface").props.onResponderRelease())
    act(() => host(tree, "lab-crop-send").props.onPress())
    const frame = onSend.mock.calls[0][0]
    expect(frame.y).toBeCloseTo(START_FRAME.y + 0.2)
    expect(frame.height).toBeCloseTo(START_FRAME.height - 0.2)
    expect(frame.width).toBe(START_FRAME.width)
  })

  it("names the button for a camera photo and for one from the gallery", () => {
    expect(text(open().tree)).toContain("Retake")
    expect(text(open({ taken: false }).tree)).toContain("Another photo")
  })

  it("holds the frame and the button still while the photo is being read", () => {
    const { tree } = open({ sending: true })
    expect(host(tree, "lab-crop-send").props.disabled).toBe(true)
    expect(text(tree)).toContain("Reading report")
  })

  it("shows why a scan failed on the photo itself", () => {
    expect(text(open({ error: "Reading took too long." }).tree)).toContain("Reading took too long.")
  })
})
