import React from "react"
import { Text } from "react-native"
import { describe, expect, it } from "vitest"
import { render } from "@/test/render"
import { AuthProvider } from "@/lib/auth-context"
import { PreferencesProvider } from "@/lib/preferences-context"
import { TimetableRowCollapsed } from "./TimetableRowCollapsed"

function row(isNow: boolean) {
  return render(
    <AuthProvider><PreferencesProvider initialLanguage="en">
      <TimetableRowCollapsed col={1} t={new Date(2026, 11, 28, 23, 55)} rowHeight={56} isNow={isNow} isQuarter={false} nowSlotPercent={50}
        summary={{ criticalParts: [], normalParts: ["150/80"], drugParts: [], hasCritical: false, hasUnsynced: false }} rowState={null} strips={null} onExpand={() => {}} />
    </PreferencesProvider></AuthProvider>,
  )
}

describe("the now line of the timetable", () => {
  it("crosses the whole row, behind readings that hide it under their words", () => {
    const tree = row(true)
    const line = tree.root.findAllByProps({ testID: "timetable-now-line" })[0]!.props.style
    expect(line).toMatchObject({ left: 0, right: 0, top: 27 })
    expect(line.zIndex).toBeUndefined()
    const reading = tree.root.findAllByType(Text).find(node => node.props.children === "150/80")!
    expect(reading.props.style.backgroundColor).toBeTruthy()
  })

  it("is drawn in the current row only", () => {
    expect(row(false).root.findAllByProps({ testID: "timetable-now-line" })).toHaveLength(0)
  })
})
