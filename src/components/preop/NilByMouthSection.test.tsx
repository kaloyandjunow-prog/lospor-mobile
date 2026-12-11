import React from "react"
import { useForm } from "react-hook-form"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { AuthProvider } from "@/lib/auth-context"
import { PreferencesProvider } from "@/lib/preferences-context"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { pressByText, queryByText, render } from "@/test/render"
import { NilByMouthSection } from "./NilByMouthSection"

vi.mock("@expo/vector-icons/Ionicons", () => ({ default: () => null }))
vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))

let read: () => Partial<PreopFormInput> = () => ({})
function Harness({ defaults, population = "ADULT", hospitalHours }: { defaults?: Partial<PreopFormInput>; population?: "ADULT" | "PEDIATRIC"; hospitalHours?: Partial<Record<string, number>> }) {
  const { control, setValue, getValues } = useForm<PreopFormInput>({ defaultValues: { fastingIntake: [], adultFasting: [], pediatricFasting: [], ...defaults } as never })
  read = () => getValues()
  return <NilByMouthSection control={control} setValue={setValue} language="en" population={population} hospitalHours={hospitalHours} />
}
const mount = (props: Parameters<typeof Harness>[0] = {}) =>
  render(<AuthProvider><PreferencesProvider initialLanguage="en"><Harness {...props} /></PreferencesProvider></AuthProvider>)
const has = (tree: ReturnType<typeof mount>, testID: string) => tree.root.findAll(node => node.props.testID === testID).length > 0
const press = (tree: ReturnType<typeof mount>, testID: string) =>
  act(() => { tree.root.find(node => node.props.testID === testID && typeof node.props.onPress === "function").props.onPress() })

describe("nil by mouth on the PWA (10.14.0)", () => {
  it("assigns an adult's ASA/ESAIC hours and shows the ward wording", () => {
    const tree = mount()
    pressByText(tree, "Assign ASA/ESAIC hours")
    expect(read().adultFasting?.map(row => [row.category, row.hoursBefore])).toEqual([
      ["CLEAR_FLUIDS", 2], ["NON_HUMAN_MILK", 6], ["LIGHT_MEAL", 6], ["FATTY_MEAL", 8],
    ])
    expect(read().pediatricFasting).toEqual([])
    expect(has(tree, "fasting-ward-preview")).toBe(true)
    expect(has(tree, "full-stomach")).toBe(false)
  })

  it("assigns the hospital's hours when Status set its own", () => {
    const tree = mount({ hospitalHours: { CLEAR_FLUIDS: 3 } })
    pressByText(tree, "Assign the hospital's hours")
    expect(read().adultFasting?.find(row => row.category === "CLEAR_FLUIDS")?.hoursBefore).toBe(3)
  })

  it("asks an emergency for the last intake instead, with a full-stomach warning", () => {
    const tree = mount({ defaults: { emergencySurgery: true } })
    expect(has(tree, "fasting-intake")).toBe(true)
    expect(queryByText(tree, "Assign ASA/ESAIC hours")).toBeNull()
    expect(has(tree, "full-stomach")).toBe(true)
    press(tree, "intake-CLEAR_FLUIDS-time")
    press(tree, "intake-CLEAR_FLUIDS-time-ok")
    const intake = read().fastingIntake ?? []
    expect(intake.map(row => row.category)).toEqual(["CLEAR_FLUIDS"])
    expect(Number.isNaN(Date.parse(intake[0]!.lastAt))).toBe(false)
    expect(has(tree, "fasted-from")).toBe(true)
  })

  it("can say nobody knows the last intake, which clears the times", () => {
    const tree = mount({ defaults: { emergencySurgery: true, fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T06:00:00.000Z" }] } })
    press(tree, "intake-unknown")
    expect(read().fastingIntakeUnknown).toBe(true)
    expect(read().fastingIntake).toEqual([])
  })

  it("asks a child's emergency for the children's kinds of intake", () => {
    const tree = mount({ population: "PEDIATRIC", defaults: { emergencySurgery: true } })
    expect(has(tree, "intake-BREAST_MILK")).toBe(true)
    expect(has(tree, "intake-FATTY_MEAL")).toBe(false)
  })

  it("lists the risks the record shows, with nothing to tick, and warns of a full stomach", () => {
    const tree = mount({ defaults: {
      currentMedications: [{ label: "Semaglutide", atcCode: "A10BJ06" }],
      comorbidities: [{ label: "Хиатална херния", code: "K44.9" }],
      preopAnswers: [{ stableKey: "A13_PREGNANCY", state: "YES", optionKey: null }],
    } as never })
    expect(has(tree, "risk-GLP1_AGONIST")).toBe(true)
    expect(has(tree, "risk-GERD_HIATAL_HERNIA")).toBe(true)
    expect(has(tree, "risk-PREGNANCY")).toBe(true)
    expect(has(tree, "risk-OPIOIDS")).toBe(false)
    const risks = tree.root.find(node => node.props.testID === "aspiration-risks")
    expect(risks.findAll(node => node.props.accessibilityRole === "checkbox")).toHaveLength(0)
    expect(has(tree, "full-stomach")).toBe(true)
  })

  it("says none were found, with no warning, for a planned case with a clean record", () => {
    const tree = mount()
    expect(queryByText(tree, "No record of increased risk of aspiration of gastric contents")).not.toBeNull()
    expect(has(tree, "full-stomach")).toBe(false)
  })
})
