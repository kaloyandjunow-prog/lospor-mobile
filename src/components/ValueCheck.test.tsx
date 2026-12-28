import type { ReactTestRenderer } from "react-test-renderer"
import { useForm } from "react-hook-form"
import { describe, expect, it } from "vitest"
import type { ReactNode } from "react"
import { renderWithPreferences } from "@/components/intraop/fluid-sheet-test-fixtures"
import { HandoverChecklist } from "@/components/postop/PostopFormSections"
import { IntraopValueChecks, LabCheck, PressureCheck, TubeSizeCheck, ValueCheck, ValueCheckProvider, type CheckedPreop } from "./ValueCheck"

const NEWBORN: CheckedPreop = { clinicalMode: "PEDIATRIC", ageValue: 5, ageUnit: "DAYS" }
const ADULT: CheckedPreop = { clinicalMode: "ADULT", ageYears: 50, weightKg: 80, heightCm: 180, sex: "MALE" }
const show = (children: ReactNode, preop: CheckedPreop) => renderWithPreferences(<ValueCheckProvider {...preop}>{children}</ValueCheckProvider>)
const texts = (tree: ReactTestRenderer) => tree.root.findAll(node => typeof node.type === "string")
  .flatMap(node => node.children.filter((child): child is string => typeof child === "string"))
const asked = (tree: ReactTestRenderer) => texts(tree).filter(text => text.startsWith("Are you sure?"))

describe("the line under an unusual value", () => {
  it("goes by the patient's age", () => {
    expect(asked(show(<ValueCheck field="heartRate" value={150} />, NEWBORN))).toEqual([])
    expect(asked(show(<ValueCheck field="heartRate" value={70} />, NEWBORN))).toHaveLength(1)
    expect(asked(show(<ValueCheck field="heartRate" value={70} />, ADULT))).toEqual([])
    expect(asked(show(<ValueCheck field="heartRate" value={70} />, { ...ADULT, ageValue: 5, ageUnit: "DAYS" }))).toEqual([])
  })

  it("knows the patient during surgery", () => {
    const tree = renderWithPreferences(
      <IntraopValueChecks preop={{ clinicalMode: "ADULT", age: 50, weight: 80 }}><ValueCheck field="bloodLossMl" value={6000} /></IntraopValueChecks>,
    )
    expect(asked(tree)).toEqual(["Are you sure? Above 5600 mL is unusual."])
  })

  it("says a swapped pressure before an unusual one, in one line", () => {
    function Page() {
      const { control } = useForm({ defaultValues: { s: 50, d: 120 } })
      return <PressureCheck control={control} systolic="s" diastolic="d" />
    }
    expect(asked(show(<Page />, ADULT))).toEqual(["Are you sure? The diastolic is not below the systolic."])
  })

  it("asks about a lab result and a tube size, kept as text or as a number", () => {
    expect(asked(show(<LabCheck test="Haemoglobin (Hb)" value={13} unit="g/L" />, ADULT))).toHaveLength(1)
    expect(asked(show(<TubeSizeCheck device="ORAL_ETT" size="4" />, ADULT))).toHaveLength(1)
    expect(asked(show(<TubeSizeCheck device="ORAL_ETT" size={null} />, ADULT))).toEqual([])
  })
})

describe("the handover checklist", () => {
  it("names a newborn's limits for a newborn and the usual ones for an adult", () => {
    const list = <HandoverChecklist value={[]} onChange={() => {}} />
    expect(texts(show(list, NEWBORN)).join("|")).toContain("HR < 100 or > 180")
    expect(texts(show(list, ADULT)).join("|")).toContain("HR < 50 or > 120")
  })
})
