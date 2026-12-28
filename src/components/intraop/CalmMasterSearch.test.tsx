import React from "react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "en", tc: (key: string) => key }) }))
vi.mock("@/theme/colors", () => ({ useShade: () => (hex: string) => hex }))

import { mistypedAmount } from "@/lib/intraop-master-search"
import { quickPickCatalog, type QuickPickCatalog } from "@/lib/intraop-quick-pick"
import { render } from "@/test/render"
import { CalmMasterSearch, masterEntries, quickPickOf, type MasterRow } from "./CalmMasterSearch"

const catalog = {
  drugCats: [{ cat: "Opioids", color: "#3b82f6", drugs: [{ name: "Fentanyl", unit: "mcg" }, { name: "Vitamin B12", unit: "mcg" }] }],
  searchOnlyDrugs: [], infusions: [], searchOnlyInfusions: [], agents: [{ name: "Sevoflurane" }], eventCats: [],
  fluids: [{ name: "Dextrose 5% (D5W)", cat: "Crystalloid" }, { name: "Saline", cat: "Crystalloid" }],
  drugRoutes: { Fentanyl: ["IV"] }, drugProfiles: { Fentanyl: { IV: { unit: "mcg", min: 0, max: 500 } } },
} as unknown as QuickPickCatalog

function search(query: string, jetOn = false) {
  quickPickCatalog.set(catalog)
  const tree = render(<CalmMasterSearch query={query} onQueryChange={() => {}} jetOn={jetOn} onPick={() => {}} />)
  const ids = Array.from(new Set(tree.root.findAll(node => typeof node.props.testID === "string").map(node => node.props.testID as string)))
  const text = (id: string) => tree.root.findAllByProps({ testID: id })[0]?.props.children as string | undefined
  return { ids, text, doses: ids.filter(id => id.startsWith("calm-master-dose-")) }
}

function pickOf(query: string, testID: string, jetOn = false) {
  quickPickCatalog.set(catalog)
  const onPick = vi.fn<(row: MasterRow) => void>()
  const tree = render(<CalmMasterSearch query={query} onQueryChange={() => {}} jetOn={jetOn} onPick={onPick} />)
  tree.root.findAllByProps({ testID }).find(node => node.props.onPress)!.props.onPress()
  return quickPickOf(onPick.mock.calls[0]![0])
}

describe("a blood pressure in the quick-add search", () => {
  const id = (entries = masterEntries(catalog, "en", key => key, false)) => `calm-master-hit-action-${entries.find(entry => entry.action === "vital")!.name}`

  it("is one row that charts it", () => {
    for (const query of ["120/70", "BP 120/70", "кръвно 120/70"]) {
      expect(pickOf(query, id()), query).toMatchObject({ kind: "vital", pressure: { systolic: 120, diastolic: 70 } })
      expect(search(query).ids.filter(item => item.startsWith("calm-master-hit-")), query).toEqual([id()])
    }
  })

  it("says so when it cannot be charted, and hands nothing over", () => {
    expect(search("70/120").text("calm-master-refused")).toContain("cannot be recorded")
    expect(pickOf("70/120", id())).toBeNull()
  })
})

describe("a number the quick-add search does not take", () => {
  it("says numbers only for a mistyped number, keeps the drug and offers no amount", () => {
    for (const query of ["fent -5", "fent-5", "fent 1e5", "fent 10o", "fent 5..5", "fent +5", "fent 5 5"]) {
      const { ids, text, doses } = search(query)
      expect(text("calm-master-numbers-only"), query).toBe("Numbers only.")
      expect(ids, query).toContain("calm-master-hit-drug-Fentanyl")
      expect(doses, query).toEqual([])
    }
  })

  it("says nothing for a proper amount, one still being typed, or a name with digits", () => {
    const entries = masterEntries(catalog, "en", key => key, false)
    for (const query of ["fent", "fent 50", "fent 50mcg", "fent 50 m", "fent 0.", "fent 0,5", "fent 50мкг", "D5W", "d5w 500", "vitamin b12", "vitamin b12 100", "saline 500 ml", "nothing 1e5"]) {
      expect(mistypedAmount(query, entries), query).toBeNull()
    }
  })

  it("hands the sheet what was typed and why it was not entered, and nothing for a proper amount", () => {
    expect(pickOf("fent 1e5", "calm-master-hit-drug-Fentanyl")).toMatchObject({ name: "Fentanyl", notEntered: "1e5 was not entered. Numbers only." })
    expect(pickOf("fent 1000000000", "calm-master-hit-drug-Fentanyl")?.notEntered).toBe("1000000000 was not entered. The most that can be entered is 100000 mcg. Check the dose and the unit.")
    expect(pickOf("fent 1000000000", "calm-master-hit-drug-Fentanyl")?.amount).toBeUndefined()
    expect(pickOf("fent 50", "calm-master-hit-drug-Fentanyl")).not.toHaveProperty("notEntered")
  })

  it("says what an inhaled agent, FGF, jet and shock take, and hands the sheet the reason", () => {
    const cases = [
      ["sevo 500", "agent-Sevoflurane", "The most that can be entered is 100%.", "agent"],
      ["sevo 5 mg", "agent-Sevoflurane", "This sheet uses %.", "agent"],
      ["FGF 500", "action-FGF", "The flow is at most 100 L/min, and FiO₂ is 21 to 100%.", "gas"],
      ["shock 900", "action-defibTitle", "The energy is a whole number from 1 to 360 J.", "shock"],
      ["jet 900", "action-jetRow", "The pressure is at most 6 bar, the rate a whole number from 10 to 600/min, and FiO₂ 21 to 100%.", "jet"],
    ] as const
    for (const [query, id, reason, kind] of cases) {
      const { text, doses } = search(query, true)
      expect(text("calm-master-refused"), query).toBe(reason)
      expect(doses, query).toEqual([])
      const pick = pickOf(query, `calm-master-hit-${id}`, true)
      expect(pick, query).toMatchObject({ kind, notEntered: expect.stringContaining(reason) })
      expect(pick?.amount, query).toBeUndefined()
    }
    expect(pickOf("FGF 1e5", "calm-master-hit-action-FGF")).toMatchObject({ kind: "gas", notEntered: "1e5 was not entered. Numbers only." })
    expect(pickOf("FGF", "calm-master-hit-action-FGF")).toBeNull()
    expect(search("sevo 2").doses).toHaveLength(1)
    // Above the agent's own range: still offered, with the usual warning.
    expect(search("sevo 12").ids).toContain("calm-master-out-of-range")
  })

  it("finds urine and blood loss, in both languages", () => {
    for (const query of ["диуреза", "урина", "urine"]) expect(search(query).ids, query).toContain("calm-master-hit-action-urineOutputLabel")
    for (const query of ["кръвозагуба", "blood loss"]) expect(search(query).ids, query).toContain("calm-master-hit-action-bloodLossLabel")
  })

  it("keeps a drug or fluid whose amount is too high, and says the most that can be entered", () => {
    const { text, ids, doses } = search("fent 1000000")
    expect(text("calm-master-refused")).toBe("The most that can be entered is 100000 mcg. Check the dose and the unit.")
    expect(ids).toContain("calm-master-hit-drug-Fentanyl")
    expect(doses).toEqual([])
    expect(search("saline 1000000").text("calm-master-refused")).toContain("100000 mL")
    expect(search("fent 100000").text("calm-master-refused")).toBeUndefined()
    expect(search("fent 100000").doses).toHaveLength(1)
  })
})
