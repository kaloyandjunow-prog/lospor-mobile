import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"

vi.mock("expo-router", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), Stack: { Screen: () => null } }))
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }))
vi.mock("@/components/MedicalDisclaimer", () => ({ MedicalDisclaimer: () => null }))
vi.mock("@/components/SettingsPickers", () => ({ InstitutionPicker: () => null }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ t: (key: string) => key }) }))

import { SETTINGS_CATEGORIES } from "./categories"
import { SettingsMainView } from "./SettingsMainView"

function mount(onOpenCategory = vi.fn()) {
  const tree = render(
    <SettingsMainView
      t={((key: string) => key) as never}
      profile={{ firstName: "Ana", lastName: "Petrova", institution: { id: "h1", name: "Hospital", city: "Sofia" } } as never}
      institutionSaving={false} institutionRequest={null} pickerOpen={false} setPickerOpen={() => {}}
      handleSelectInstitution={() => {}} handleLeaveInstitution={() => {}} handleSignOut={() => {}}
      authorityNavigation={null} isAdmin={false} displayName="Ana Petrova" onOpenCategory={onOpenCategory}
    />,
  )
  return { tree, onOpenCategory }
}

describe("the PWA settings screen (10.10): sections as on the web", () => {
  it("lists the web's sections in the web's order, then the PWA's own, and no Access section", () => {
    expect(SETTINGS_CATEGORIES.map(category => category.id)).toEqual([
      "smartFunctions", "clinicalDefaults", "appearance", "units", "privacy", "notifications", "help", "diagnostics",
    ])
  })

  it("keeps profile and institution at the top, and each section row opens that section", () => {
    const { tree, onOpenCategory } = mount()
    const json = JSON.stringify(tree.toJSON())
    expect(json).toContain("Ana Petrova")
    expect(json).toContain("Hospital")
    for (const category of SETTINGS_CATEGORIES) expect(json).toContain(category.title)
    const row = tree.root.findAll(node => typeof node.props.onPress === "function" && typeof node.type !== "string"
      && JSON.stringify(node.props.label) === JSON.stringify("unitsOfMeasurementSection"))[0]
    act(() => row!.props.onPress())
    expect(onOpenCategory).toHaveBeenCalledWith("units")
  })
})
