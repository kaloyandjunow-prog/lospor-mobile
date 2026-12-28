import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))
vi.mock("expo-haptics", () => ({}))

import { FluidSheet } from "./FluidSheet"
import { FLUIDS, renderWithPreferences } from "./fluid-sheet-test-fixtures"

describe("FluidSheet's question about an unusual volume", () => {
  const texts = (mode: "VOLUME" | "BOLUS") => JSON.stringify(renderWithPreferences(
    <FluidSheet visible onClose={() => {}} fluidList={FLUIDS} flFluid={FLUIDS[1]} setFlFluid={() => {}}
      flVol="5000" setFlVol={() => {}} flBolus="5000" setFlBolus={() => {}} flEntryMode={mode} setFlEntryMode={() => {}}
      flRate="" setFlRate={() => {}} onConfirm={() => {}} />,
  ).toJSON())

  it("is asked for a bolus, and never for the size of a bag", () => {
    expect(texts("BOLUS")).toContain("Are you sure? Above 3000 mL is unusual.")
    expect(texts("VOLUME")).not.toContain("Are you sure?")
  })
})
