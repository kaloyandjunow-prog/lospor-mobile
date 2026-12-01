import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

import { render } from "@/test/render"
import { useGasSettingsEntry } from "./use-gas-settings-entry"

describe("confirming the gas settings", () => {
  it("closes the sheet before the save finishes, so a second tap on Start cannot write the setting twice", async () => {
    let finish: () => void = () => {}
    const save = vi.fn(() => new Promise<null>(resolve => { finish = () => resolve(null) }))
    let entry!: ReturnType<typeof useGasSettingsEntry>
    function Harness() {
      entry = useGasSettingsEntry(save as never, vi.fn(), null, vi.fn())
      return null
    }
    render(<Harness />)
    act(() => { entry.openGasSettings(undefined, { fgf: 2, carrierGas: "air", fio2: 100 }, "start") })
    expect(entry.gasOpen).toBe(true)

    let confirming!: Promise<void>
    act(() => { confirming = entry.confirmGasSettings() })
    // The save is still in flight, and the sheet is already closed.
    expect(save).toHaveBeenCalledTimes(1)
    expect(entry.gasOpen).toBe(false)

    await act(async () => { finish(); await confirming })
    expect(save).toHaveBeenCalledTimes(1)
  })
})
