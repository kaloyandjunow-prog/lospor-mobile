import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

const seen = vi.hoisted(() => ({ props: {} as Record<string, unknown> }))
vi.mock("@/components/ClinicalNumberInput", () => ({ ClinicalNumberInput: (props: Record<string, unknown>) => { seen.props = props; return null } }))

import { renderWithPreferences as render } from "@/components/intraop/fluid-sheet-test-fixtures"
import { ValueCheckProvider } from "@/components/ValueCheck"
import { VolumeInput } from "./VolumeInput"

describe("VolumeInput", () => {
  it("offers a child's volumes by weight, with the ready number, and sets the whole volume", () => {
    const onChange = vi.fn()
    render(<ValueCheckProvider clinicalMode="PEDIATRIC" ageYears={2} ageValue={2} ageUnit="YEARS" weightKg={10}><VolumeInput field="urineMl" value={null} onChange={onChange} /></ValueCheckProvider>)
    expect(seen.props).toMatchObject({ quickValues: [10, 20, 50, 100], step: 5 })
    expect((seen.props.quickLabels as string[])[1]).toBe("2 mL/kg · 20 mL")
    act(() => (seen.props.onChange as (value: number) => void)(20))
    expect(onChange).toHaveBeenCalledWith(20)
  })
  it("keeps the usual buttons for an adult, and none for a child without a weight", () => {
    render(<ValueCheckProvider clinicalMode="ADULT" ageYears={40} weightKg={70}><VolumeInput field="bloodLossMl" value={null} onChange={() => {}} /></ValueCheckProvider>)
    expect(seen.props).toMatchObject({ quickValues: [100, 250, 500, 1000], quickLabels: ["100", "250", "500", "1000"], step: 50 })
    render(<ValueCheckProvider clinicalMode="PEDIATRIC" ageYears={2} ageValue={2} ageUnit="YEARS"><VolumeInput field="bloodLossMl" value={null} onChange={() => {}} /></ValueCheckProvider>)
    expect(seen.props.quickValues).toEqual([])
  })
})
