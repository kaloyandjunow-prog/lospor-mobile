import { describe, expect, it } from "vitest"
import { amountProposals, latinQueries, masterSearch, parseAmountQuery, settingProposals, type MasterEntry } from "./intraop-master-search"
import { quickPick } from "./intraop-quick-pick"

const entry = (kind: MasterEntry["kind"], name: string, extra: Partial<MasterEntry> = {}): MasterEntry =>
  ({ kind, name, label: name, group: "", color: "#000", ...extra })

describe("the row panel's search over everything", () => {
  const entries = [
    entry("drug", "Propofol"), entry("infusion", "Propofol"), entry("drug", "Ephedrine"), entry("event", "Hypotension", { complication: true }),
    entry("fluid", "Ringer lactate"), entry("agent", "Sevoflurane"), entry("action", "Vitals", { action: "vital" }),
    entry("drug", "Prochlorperazine", { searchOnly: true }), entry("event", "Intubation", { label: "Интубация" }),
  ]

  it("finds every kind, best match first, the main list before search-only medicines", () => {
    expect(masterSearch("pro", entries).map(hit => `${hit.kind}:${hit.name}`))
      .toEqual(["drug:Propofol", "infusion:Propofol", "drug:Prochlorperazine"])
    expect(masterSearch("ringer", entries)[0]).toMatchObject({ kind: "fluid" })
    expect(masterSearch("sevo", entries)[0]).toMatchObject({ kind: "agent" })
    expect(masterSearch("vitals", entries)[0]).toMatchObject({ kind: "action", action: "vital" })
  })

  it("matches the name as shown, and the words colleagues use for an event", () => {
    expect(masterSearch("интуб", entries)[0]).toMatchObject({ name: "Intubation" })
    expect(masterSearch("hypot", entries)[0]).toMatchObject({ name: "Hypotension", complication: true })
  })

  it("puts a medicine typed by its name before the complications it is one of the words for", () => {
    const list = [entry("event", "Hyperglycaemia", { label: "Хипергликемия", complication: true }), entry("event", "Hyperkalaemia", { label: "Хиперкалиемия", complication: true }),
      entry("drug", "Regular insulin / Actrapid"), entry("infusion", "Regular insulin / Actrapid")]
    for (const query of ["инсулин", "insulin"]) expect(masterSearch(query, list).slice(0, 2).map(hit => hit.kind), query).toEqual(["drug", "infusion"])
    expect(masterSearch("хипергл", list)[0]).toMatchObject({ name: "Hyperglycaemia" })
  })

  it("finds a medicine named in Latin script from Bulgarian letters", () => {
    expect(masterSearch("проп", entries).map(hit => hit.name)).toContain("Propofol")
    expect(masterSearch("сево", entries)[0]).toMatchObject({ name: "Sevoflurane" })
    expect(latinQueries("рокур")).toEqual(["rokur", "rocur"])
    expect(latinQueries("nor")).toEqual([])
  })

  it("finds nothing for an empty box, and keeps to the limit", () => {
    expect(masterSearch("  ", entries)).toEqual([])
    expect(masterSearch("e", entries, 2)).toHaveLength(2)
  })
})

describe("a pick waiting for its sheet", () => {
  it("is taken once, and only by the sheet of its kind", () => {
    quickPick.set({ kind: "drug", name: "Fentanyl" })
    expect(quickPick.take("fluid")).toBeNull()
    expect(quickPick.waiting("drug")).toBe(true)
    expect(quickPick.take("drug")).toEqual({ kind: "drug", name: "Fentanyl" })
    expect(quickPick.take("drug")).toBeNull()
  })
})

describe("a number typed after a name", () => {
  it("is read with a comma or a dot, and a unit after it", () => {
    expect(parseAmountQuery("nor 8")).toEqual({ text: "nor", amount: 8, unitHint: null })
    expect(parseAmountQuery("нор 0,05")).toEqual({ text: "нор", amount: 0.05, unitHint: null })
    expect(parseAmountQuery("lido 2%")).toEqual({ text: "lido", amount: 2, unitHint: "%" })
    expect(parseAmountQuery("fent 50 mcg")).toEqual({ text: "fent", amount: 50, unitHint: "mcg" })
    expect(parseAmountQuery("nor")).toBeNull()
    expect(parseAmountQuery("8")).toBeNull()
  })

  const noradrenalineInfusion = { unit: "mcg/kg/min", routes: ["IV"], profiles: { IV: { unit: "mcg/kg/min", min: 0, max: 2 } } }
  const lidocaineBolus = {
    unit: "mg", routes: ["IV", "Local infiltration", "PD"],
    profiles: {
      IV: { unit: "mg", min: 0, max: 500 },
      "Local infiltration": { unit: "mL", min: 0, max: 50, concentrationOptions: ["0.5%", "1%", "2%", "5%"] },
      PD: { unit: "mL", min: 0, max: 50, concentrationOptions: ["1%", "2%"] },
    },
  }

  it("offers an infusion in its own unit and as the pump rate, saying when the number is outside the library's range", () => {
    expect(amountProposals("infusion", noradrenalineInfusion, 8, null)).toEqual([
      { amount: 8, unit: "mcg/kg/min", route: "IV", outOfRange: true },
      { amount: 8, unit: "mL/hr", route: "IV", entryUnit: "mL/hr", outOfRange: false },
    ])
    expect(amountProposals("infusion", noradrenalineInfusion, 0.1, null)[0].outOfRange).toBe(false)
  })

  it("offers a bolus once per unit, on the first route with it, and a strength only where the library lists it", () => {
    expect(amountProposals("drug", lidocaineBolus, 10, null)).toEqual([
      { amount: 10, unit: "mg", route: "IV", outOfRange: false },
      { amount: 10, unit: "mL", route: "Local infiltration", outOfRange: false },
    ])
    expect(amountProposals("drug", lidocaineBolus, 2, null)).toContainEqual({ unit: "%", route: "Local infiltration", concentration: "2%", outOfRange: false })
    expect(amountProposals("drug", lidocaineBolus, 2, "%")).toEqual([{ unit: "%", route: "Local infiltration", concentration: "2%", outOfRange: false }])
    expect(amountProposals("drug", lidocaineBolus, 10, "ml")).toEqual([{ amount: 10, unit: "mL", route: "Local infiltration", outOfRange: false }])
    expect(amountProposals("drug", lidocaineBolus, 10, "мг")).toEqual([{ amount: 10, unit: "mg", route: "IV", outOfRange: false }])
  })

  it("offers the pump rate on the first route even when another route is charted in mL/hr", () => {
    const lidocaineInfusion = { unit: "mg/kg/hr", routes: ["IV", "PD"], profiles: { IV: { unit: "mg/kg/hr", min: 0, max: 10 }, PD: { unit: "mL/hr", min: 0, max: 50 } } }
    expect(amountProposals("infusion", lidocaineInfusion, 10, null)).toEqual([
      { amount: 10, unit: "mg/kg/hr", route: "IV", outOfRange: false },
      { amount: 10, unit: "mL/hr", route: "PD", outOfRange: false },
      { amount: 10, unit: "mL/hr", route: "IV", entryUnit: "mL/hr", outOfRange: false },
    ])
  })

  it("uses the medicine's own unit when the library gives no routes", () => {
    expect(amountProposals("drug", { unit: "mcg" }, 8, null)).toEqual([{ amount: 8, unit: "mcg", route: undefined, outOfRange: false }])
  })
})

describe("a number after FGF, Jet or Shock", () => {
  it("is a flow, and from 21 also FiO2, within what the gas sheet accepts", () => {
    expect(settingProposals("gas", 2)).toEqual([{ amount: 2, unit: "L/min", field: "fgf", outOfRange: false }])
    expect(settingProposals("gas", 50)).toEqual([
      { amount: 50, unit: "L/min", field: "fgf", outOfRange: true },
      { amount: 50, unit: "% FiO2", field: "fio2", outOfRange: false },
    ])
    expect(settingProposals("gas", 150)).toEqual([])
  })

  it("is a jet pressure up to 6 bar, a rate from 10 per minute, and FiO2 from 21", () => {
    expect(settingProposals("jet", 2)).toEqual([{ amount: 2, unit: "bar", field: "pressure", outOfRange: false }])
    expect(settingProposals("jet", 150)).toEqual([{ amount: 150, unit: "/min", field: "rate", outOfRange: false }])
    expect(settingProposals("jet", 60).map(item => item.field)).toEqual(["rate", "fio2"])
  })

  it("is a shock's energy in joules, 1 to 360", () => {
    expect(settingProposals("shock", 200)).toEqual([{ amount: 200, unit: "J", field: "energy", outOfRange: false }])
    expect(settingProposals("shock", 500)).toEqual([])
  })

  it("finds FGF by the words for oxygen", () => {
    const actions = [entry("action", "FGF", { action: "gas", keywords: ["кислород", "O2"] }), entry("action", "Шок", { action: "shock", keywords: ["дефибрилация"] })]
    expect(masterSearch("кисл", actions)[0]).toMatchObject({ action: "gas" })
    expect(masterSearch("дефиб", actions)[0]).toMatchObject({ action: "shock" })
  })
})
