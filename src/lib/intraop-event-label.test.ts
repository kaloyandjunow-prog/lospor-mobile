import { describe, expect, it } from "vitest"
import { buildEventLabel, rowEventText } from "./intraop-event-label"
import type { LogEvent } from "@/lib/intraop-log-event"

const ev = (e: Partial<LogEvent>): LogEvent => e as LogEvent
const colors = { drugColor: () => "#drug", clinicalEventColor: () => "#evt" }

describe("buildEventLabel", () => {
  it("drug uses the drug colour resolver when no explicit colour", () => {
    expect(buildEventLabel(ev({ type: "drug", name: "Propofol", dose: "100", unit: "mg" }), undefined, colors))
      .toEqual({ text: "Propofol 100 mg", color: "#drug", sub: undefined })
  })

  it("says the strength and the route of a dose given in millilitres (10.18.0)", () => {
    const text = buildEventLabel(ev({ type: "drug", name: "Bupivacaine", dose: "2", unit: "mL", concentration: "0.5%", drugRoute: "IT" }), undefined, { ...colors, language: "bg" }).text
    expect(text).toContain("0.5%")
    expect(text).toContain("интратекално")
  })

  it("still renders a historical medication after its current rule hides it", () => {
    const historical = ev({
      type: "drug",
      name: "Hideamine",
      dose: "12",
      unit: "mg",
      clinicalRuleKey: "institution.hideamine",
      clinicalRuleVersion: "9",
      clinicalRuleSourceIds: ["source-hidden"],
      clinicalPresetId: "institution-preset",
      clinicalPresetVersion: 4,
      clinicalPresetScope: "INSTITUTION",
    })

    expect(buildEventLabel(historical, undefined, colors)).toEqual({
      text: "Hideamine 12 mg",
      color: "#drug",
      sub: undefined,
    })
  })

  it("vital builds BP/HR with trend arrows vs the previous vital", () => {
    const out = buildEventLabel(
      ev({ type: "vital", systolic: 130, diastolic: 80, heartRate: 90 }),
      ev({ type: "vital", systolic: 120, heartRate: 90 }),
      colors,
    )
    expect(out.text).toContain("BP 130 ↑/80")
    expect(out.text).toContain("HR 90") // change < 5 -> no arrow
    expect(out.color).toBe("#22c55e")
  })

  it("gives a BIS/TOF/CVP-only observation a readable event-log label", () => {
    const out = buildEventLabel(
      ev({ type: "vital", bis: 45, tofRatio: 0.7, cvp: 8 }),
      undefined,
      colors,
    )
    expect(out.text).toContain("BIS 45")
    expect(out.text).toContain("TOF 0.7")
    expect(out.text).toContain("CVP 8")
  })

  it("clinical_event strips the qualifier before resolving colour", () => {
    expect(buildEventLabel(ev({ type: "clinical_event", label: "Hypotension (severe)" }), undefined, colors))
      .toEqual({ text: "Hypotension (severe)", color: "#evt" })
  })

  it("infusion rate change and stop", () => {
    expect(buildEventLabel(ev({ type: "infusion_rate", name: "Noradrenaline", rate: "8", unit: "mcg/min" }), undefined, colors))
      .toMatchObject({ text: "Noradrenaline → 8 mcg/min", sub: "Rate changed" })
    expect(buildEventLabel(ev({ type: "infusion_stop", name: "Noradrenaline" }), undefined, colors))
      .toMatchObject({ text: "Noradrenaline stopped", color: "#64748b" })
  })

  it("labels rate fluids without presenting their rate as a volume", () => {
    expect(buildEventLabel(ev({ type:"fluid_start", name:"Ringer", fluidEntryMode:"RATE", rate:"70", unit:"mL/h" }), undefined, colors))
      .toMatchObject({ text:"Ringer 70 mL/h", sub:"Fluid rate started" })
    expect(buildEventLabel(ev({ type:"fluid_rate", name:"Ringer", rate:"90", unit:"mL/h" }), undefined, colors))
      .toMatchObject({ text:"Ringer → 90 mL/h", sub:"Fluid rate changed" })
    expect(buildEventLabel(ev({ type:"fluid_end", name:"Ringer", administeredVolumeMl:55 }), undefined, colors))
      .toMatchObject({ text:"Ringer complete · 55 mL" })
  })

  it("says a fluid bolus is one in its row, and leaves a bag as it is", () => {
    expect(rowEventText(ev({ type: "fluid_start", bolus: true }), "Ringer 160 mL", "Болус")).toBe("Болус Ringer 160 mL")
    expect(rowEventText(ev({ type: "fluid_start" }), "Ringer 500 mL", "Болус")).toBe("Ringer 500 mL")
  })

  it("agent on/off and gas", () => {
    expect(buildEventLabel(ev({ type: "agent_start", name: "Sevoflurane", value: "2" }), undefined, colors))
      .toMatchObject({ text: "Sevoflurane 2%", sub: "Volatile" })
    expect(buildEventLabel(ev({ type: "gas_stop" }), undefined, colors))
      .toMatchObject({ text: "Gas settings stopped" })
  })
})
