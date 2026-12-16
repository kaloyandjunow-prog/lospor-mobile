import React from "react"
import { Platform } from "react-native"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { QuestionnaireScan } from "./QuestionnaireScan"

vi.mock("@/theme/colors", async importOriginal => ({ ...await importOriginal<object>(), useShade: () => (hex: string) => hex }))
vi.mock("@/lib/qr-camera-web", () => ({ startQrCamera: vi.fn(async () => () => {}) }))
vi.mock("@/components/AppModal", () => ({ AppModal: ({ children }: { children: React.ReactNode }) => <>{children}</> }))

const tc = (key: string) => key
const form = { getValues: () => undefined, setValue: vi.fn() }
const scan = (enabled: boolean) => render(<QuestionnaireScan enabled={enabled} pediatric={false} form={form} tc={tc as never} language="bg" />)
const os = Platform.OS

describe("the patient questionnaire's scan (10.17.0)", () => {
  beforeEach(() => { (Platform as { OS: string }).OS = "web" })
  afterEach(() => { (Platform as { OS: string }).OS = os })

  it("is offered only where the hospital turned it on", () => {
    expect(scan(false).root.findAll(node => node.props.testID === "questionnaire-scan")).toHaveLength(0)
    expect(scan(true).root.findAll(node => node.props.testID === "questionnaire-scan").length).toBeGreaterThan(0)
  })

  it("needs the browser's camera, so the installed app does not offer it", () => {
    (Platform as { OS: string }).OS = "android"
    expect(scan(true).root.findAll(node => node.props.testID === "questionnaire-scan")).toHaveLength(0)
  })

  it("opens the camera and closes it again", () => {
    const tree = scan(true)
    act(() => { tree.root.findAll(node => node.props.testID === "questionnaire-scan")[0].props.onPress() })
    expect(tree.root.findAll(node => node.props.testID === "questionnaire-camera").length).toBeGreaterThan(0)
    act(() => { tree.root.findAll(node => node.props.testID === "questionnaire-camera-close")[0].props.onPress() })
    expect(tree.root.findAll(node => node.props.testID === "questionnaire-camera")).toHaveLength(0)
  })
})
