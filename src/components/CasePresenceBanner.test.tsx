import React from "react"
import { describe, expect, it, vi } from "vitest"

const tc = (key: string) => ({ pillAirway: "Дихателни пътища", activityLaneDrugs: "Медикаменти" } as Record<string, string>)[key] ?? key
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "bg", tc }) }))
vi.mock("@/theme/shade", () => ({ useShade: () => (hex: string) => hex }))
const snapshot = vi.fn()
vi.mock("@/lib/case-activity-store", () => ({ useCaseActivityStore: (...args: unknown[]) => snapshot(...args) }))

import { getByText, queryByText, render } from "@/test/render"
import { CasePresenceBanner } from "./CasePresenceBanner"

const glow = { entries: {}, sections: {}, fields: {} }

describe("the case presence notice", () => {
  it("names everyone who has the case open", () => {
    snapshot.mockReturnValue({ presence: { people: [{ name: "Мария", you: true }, { name: "Иван", you: false }], screens: 2 }, activity: null, glow })
    const tree = render(<CasePresenceBanner caseId="case-1" />)
    expect(getByText(tree, "Случаят е отворен от: Мария (вие), Иван")).toBeTruthy()
  })

  it("is not there while the screen is alone", () => {
    snapshot.mockReturnValue({ presence: { people: [{ name: "Мария", you: true }], screens: 1 }, activity: null, glow })
    const tree = render(<CasePresenceBanner caseId="case-1" />)
    expect(queryByText(tree, "Случаят е отворен от: Мария (вие)")).toBeNull()
  })

  it("with editing cues on, names each other person and where they are (10.15.0)", () => {
    snapshot.mockReturnValue({
      presence: {
        activity: true,
        screens: 3,
        people: [
          { name: "д-р Иван Петров", you: true, userId: "ivan", section: "intraop" },
          { name: "Мария Иванова", you: false, userId: "maria", section: "intraop:drugs" },
          { name: "д-р Георги Димитров", you: false, userId: "georgi", section: "preop:airway" },
        ],
      },
      activity: null,
      glow,
    })
    const tree = render(<CasePresenceBanner caseId="case-1" />)
    expect(getByText(tree, "В случая сега:")).toBeTruthy()
    expect(tree.root.findAll(node => node.props.testID === "case-presence-person-maria").length).toBeGreaterThan(0)
    expect(getByText(tree, "— Медикаменти")).toBeTruthy()
    expect(getByText(tree, "— Дихателни пътища")).toBeTruthy()
    expect(queryByText(tree, "д-р Иван Петров")).toBeNull()
  })
})
