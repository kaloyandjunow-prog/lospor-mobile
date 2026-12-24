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
  searchOnlyDrugs: [], infusions: [], searchOnlyInfusions: [], agents: [], eventCats: [],
  fluids: [{ name: "Dextrose 5% (D5W)", cat: "Crystalloid" }, { name: "Saline", cat: "Crystalloid" }],
  drugRoutes: { Fentanyl: ["IV"] }, drugProfiles: { Fentanyl: { IV: { unit: "mcg", min: 0, max: 500 } } },
} as unknown as QuickPickCatalog

function search(query: string) {
  quickPickCatalog.set(catalog)
  const tree = render(<CalmMasterSearch query={query} onQueryChange={() => {}} jetOn={false} onPick={() => {}} />)
  const ids = Array.from(new Set(tree.root.findAll(node => typeof node.props.testID === "string").map(node => node.props.testID as string)))
  const text = (id: string) => tree.root.findAllByProps({ testID: id })[0]?.props.children as string | undefined
  return { ids, text, doses: ids.filter(id => id.startsWith("calm-master-dose-")) }
}

function pickOf(query: string, testID: string) {
  quickPickCatalog.set(catalog)
  const onPick = vi.fn<(row: MasterRow) => void>()
  const tree = render(<CalmMasterSearch query={query} onQueryChange={() => {}} jetOn={false} onPick={onPick} />)
  tree.root.findAllByProps({ testID }).find(node => node.props.onPress)!.props.onPress()
  return quickPickOf(onPick.mock.calls[0]![0])
}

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
