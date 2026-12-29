import React from "react"
import { describe, expect, it, vi } from "vitest"

const tc = (key: string) => ({ pillAirway: "Дихателни пътища", activityLaneDrugs: "Медикаменти" } as Record<string, string>)[key] ?? key
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "bg", tc }) }))
vi.mock("@/theme/shade", () => ({ useShade: () => (hex: string) => hex }))
const snapshot = vi.fn()
vi.mock("@/lib/case-activity-store", () => ({ useCaseActivityStore: (...args: unknown[]) => snapshot(...args) }))

const sheet = vi.hoisted(() => vi.fn())
vi.mock("@/lib/notify", () => ({ actionSheet: sheet }))

import { getByText, queryByText, render } from "@/test/render"
import { act, type ReactTestRenderer } from "react-test-renderer"
import { CasePresenceBanner } from "./CasePresenceBanner"

const glow = { entries: {}, sections: {}, fields: {} }

function tapped(tree: ReactTestRenderer) {
  sheet.mockClear()
  act(() => { tree.root.findAll(node => node.props.testID === "case-presence" && node.props.onPress)[0].props.onPress() })
  return sheet.mock.calls[0]
}

describe("the case presence notice", () => {
  it("names everyone who has the case open", () => {
    snapshot.mockReturnValue({ presence: { people: [{ name: "Мария", you: true }, { name: "Иван", you: false }], screens: 2 }, activity: null, glow })
    const tree = render(<CasePresenceBanner caseId="case-1" />)
    expect(getByText(tree, "И")).toBeTruthy()
    expect(tapped(tree)[0]).toBe("Случаят е отворен от: Мария (вие), Иван")
  })

  it("is not there while the screen is alone", () => {
    snapshot.mockReturnValue({ presence: { people: [{ name: "Мария", you: true }], screens: 1 }, activity: null, glow })
    const tree = render(<CasePresenceBanner caseId="case-1" />)
    expect(tree.toJSON()).toBeNull()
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
    expect(getByText(tree, "МИ")).toBeTruthy()
    expect(tree.root.findAll(node => node.props.testID === "case-presence-person-maria").length).toBeGreaterThan(0)
    expect(tapped(tree).slice(0, 2)).toEqual(["В случая сега", "Мария Иванова — Медикаменти\nд-р Георги Димитров — Дихателни пътища"])
    expect(queryByText(tree, "д-р Иван Петров")).toBeNull()
  })
})
