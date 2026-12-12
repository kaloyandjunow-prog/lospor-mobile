import React from "react"
import { act, type ReactTestRenderer } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import type { QuickLoginTabletView } from "@lospor/core/quick-login"
import { queryByText, render } from "@/test/render"
import { STRINGS } from "@/i18n/strings"
import { QuickLoginError } from "@/lib/quick-login"
import { QuickLoginPanel } from "./QuickLoginPanel"

vi.mock("@/lib/api", () => ({ ApiError: class extends Error {}, apiFetch: vi.fn(), apiUrl: (p: string) => p, clearToken: vi.fn(), setToken: vi.fn() }))

const view: QuickLoginTabletView = {
  enabled: true, available: true, tabletName: "Операционна 3", pinLength: 4, idleLogoutMinutes: null,
  people: [{ id: "u1", name: "д-р Иван Петров" }, { id: "u2", name: "Мария Иванова" }],
}
const t = (key: keyof typeof STRINGS.bg) => STRINGS.bg[key]
const byId = (tree: ReactTestRenderer, id: string) => tree.root.find(node => node.props.testID === id && typeof node.props.onPress === "function")
const press = async (tree: ReactTestRenderer, id: string) => { await act(async () => { byId(tree, id).props.onPress() }) }
const typePin = async (tree: ReactTestRenderer, pin: string) => { for (const digit of pin) await press(tree, `pin-key-${digit}`) }

describe("quick login panel", () => {
  it("shows the tablet's names, then a PIN pad that signs in by itself at the last digit", async () => {
    const onQuickLogin = vi.fn(async () => {})
    const tree = render(<QuickLoginPanel view={view} language="bg" t={t} onQuickLogin={onQuickLogin} onUsePassword={vi.fn()} />)
    expect(queryByText(tree, "Кой влиза?")).not.toBeNull()
    expect(queryByText(tree, "Мария Иванова")).not.toBeNull()
    await press(tree, "quick-login-person-u2")
    expect(queryByText(tree, "ПИН за Мария Иванова")).not.toBeNull()
    await typePin(tree, "258")
    expect(onQuickLogin).not.toHaveBeenCalled()
    await typePin(tree, "0")
    expect(onQuickLogin).toHaveBeenCalledWith("u2", "2580")
  })

  it("says how many tries are left after a wrong PIN and clears the pad", async () => {
    const onQuickLogin = vi.fn(async () => { throw new QuickLoginError("WRONG_PIN", 2) })
    const tree = render(<QuickLoginPanel view={view} language="bg" t={t} onQuickLogin={onQuickLogin} onUsePassword={vi.fn()} />)
    await press(tree, "quick-login-person-u1")
    await typePin(tree, "1111")
    expect(queryByText(tree, "Грешен ПИН код. Остават 2 опита.")).not.toBeNull()
    expect(tree.root.find(node => node.props.testID === "pin-dots").props.accessibilityLabel).toBe("0 / 4")
  })

  it("sends the person to the password, with the reason, when only the password can help", async () => {
    const onUsePassword = vi.fn()
    const onQuickLogin = vi.fn(async () => { throw new QuickLoginError("LOCKED") })
    const tree = render(<QuickLoginPanel view={view} language="bg" t={t} onQuickLogin={onQuickLogin} onUsePassword={onUsePassword} />)
    await press(tree, "quick-login-person-u1")
    await typePin(tree, "1111")
    expect(onUsePassword).toHaveBeenCalledWith("Твърде много грешни опити. Влезте с паролата си.")
  })

  it("offers the password form for anyone else", async () => {
    const onUsePassword = vi.fn()
    const tree = render(<QuickLoginPanel view={view} language="bg" t={t} onQuickLogin={vi.fn()} onUsePassword={onUsePassword} />)
    await press(tree, "quick-login-other")
    expect(onUsePassword).toHaveBeenCalledWith()
  })
})

describe("tries left, in Bulgarian", () => {
  it("uses the singular for the last try", async () => {
    const { quickLoginErrorText } = await import("@/lib/quick-login")
    expect(quickLoginErrorText(new QuickLoginError("WRONG_PIN", 1), "bg")).toBe("Грешен ПИН код. Остава 1 опит.")
    expect(quickLoginErrorText(new QuickLoginError("WRONG_PIN", 3), "bg")).toBe("Грешен ПИН код. Остават 3 опита.")
    expect(quickLoginErrorText(new QuickLoginError("WRONG_PIN", 1), "en")).toBe("Wrong PIN. 1 try left.")
  })
})
