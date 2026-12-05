import React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  logout: vi.fn(async () => {}),
  confirmAction: vi.fn(async () => true),
}))
vi.mock("@/lib/api", () => ({ apiFetch: mocks.apiFetch }))
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ logout: mocks.logout }) }))
vi.mock("@/lib/notify", () => ({ confirmAction: mocks.confirmAction }))

import { passwordChangeProblem } from "@/lib/account-security"
import { AccountPasswordCard } from "./AccountPasswordCard"
import { AccountSessionsCard } from "./AccountSessionsCard"

const t = (key: string) => key
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const flush = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve() })
const byId = (tree: ReturnType<typeof render>, id: string) => tree.root.find(node => node.props.testID === id && typeof node.props.onPress === "function" || node.props.testID === id && typeof node.props.onChangeText === "function")
const text = (tree: ReturnType<typeof render>) => JSON.stringify(tree.toJSON())

beforeEach(() => { mocks.apiFetch.mockReset(); mocks.logout.mockClear(); mocks.confirmAction.mockClear().mockResolvedValue(true) })

describe("change password on the PWA (as on the web)", () => {
  it("checks the policy and the repeat before anything is sent", () => {
    expect(passwordChangeProblem("short", "short")).toBe("too_short")
    expect(passwordChangeProblem("Longer#Pass1", "Longer#Pass2")).toBe("MISMATCH")
    expect(passwordChangeProblem("Longer#Pass1", "Longer#Pass1")).toBeNull()
  })

  async function fill(tree: ReturnType<typeof render>, next = "Longer#Pass1") {
    act(() => byId(tree, "account-current-password").props.onChangeText("Old#Pass123"))
    act(() => byId(tree, "account-new-password").props.onChangeText(next))
    act(() => byId(tree, "account-confirm-password").props.onChangeText(next))
  }
  const press = (tree: ReturnType<typeof render>) => act(async () => {
    tree.root.find(node => node.props.accessibilityRole === "button" && typeof node.props.onPress === "function" && typeof node.type !== "string").props.onPress()
  })

  it("sends the change and then signs this device out, since the server ended every session", async () => {
    mocks.apiFetch.mockResolvedValue(json({ ok: true }))
    const tree = render(<AccountPasswordCard t={t as never} />)
    await fill(tree)
    await press(tree); await flush()
    expect(mocks.apiFetch).toHaveBeenCalledWith("/api/user/change-password", { method: "POST", body: JSON.stringify({ currentPassword: "Old#Pass123", newPassword: "Longer#Pass1" }) })
    expect(mocks.logout).toHaveBeenCalled()
  })

  it("a wrong current password is said, and nobody is signed out", async () => {
    mocks.apiFetch.mockResolvedValue(json({ error: "Current password is incorrect" }, 400))
    const tree = render(<AccountPasswordCard t={t as never} />)
    await fill(tree)
    await press(tree); await flush()
    expect(text(tree)).toContain("acctCurrentPasswordIncorrect")
    expect(mocks.logout).not.toHaveBeenCalled()
  })
})

describe("signed-in devices on the PWA (as on the web)", () => {
  const sessions = [
    { id: "s-this", clientType: "PWA", deviceLabel: "Ward tablet", lastSeenAt: "2026-12-05T08:00:00Z", expiresAt: "2026-12-12T08:00:00Z", current: true },
    { id: "s-lost", clientType: "NATIVE", deviceLabel: null, lastSeenAt: "2026-12-01T08:00:00Z", expiresAt: "2026-12-08T08:00:00Z", current: false },
  ]

  it("lists the sessions and signs out one device after asking", async () => {
    mocks.apiFetch.mockResolvedValueOnce(json({ sessions })).mockResolvedValueOnce(json({ ok: true }))
    const tree = render(<AccountSessionsCard t={t as never} language="en" />)
    await flush()
    expect(text(tree)).toContain("Ward tablet")
    expect(text(tree)).toContain("acctUnknownDevice")
    await act(async () => { byId(tree, "account-revoke-s-lost").props.onPress() }); await flush()
    expect(mocks.confirmAction).toHaveBeenCalled()
    expect(mocks.apiFetch).toHaveBeenLastCalledWith("/api/user/sessions/s-lost", { method: "DELETE" })
    expect(tree.root.findAll(node => node.props.testID === "account-session-s-lost")).toHaveLength(0)
  })

  it("signs out every other device, keeping this one", async () => {
    mocks.apiFetch.mockResolvedValueOnce(json({ sessions })).mockResolvedValueOnce(json({ ok: true }))
    const tree = render(<AccountSessionsCard t={t as never} language="en" />)
    await flush()
    await act(async () => { byId(tree, "account-revoke-others").props.onPress() }); await flush()
    expect(mocks.apiFetch).toHaveBeenLastCalledWith("/api/user/sessions", { method: "DELETE" })
    expect(tree.root.findAll(node => node.props.testID === "account-session-s-this").length).toBeGreaterThan(0)
    expect(tree.root.findAll(node => node.props.testID === "account-session-s-lost")).toHaveLength(0)
  })

  it("nothing is ended when the question is declined", async () => {
    mocks.confirmAction.mockResolvedValue(false)
    mocks.apiFetch.mockResolvedValueOnce(json({ sessions }))
    const tree = render(<AccountSessionsCard t={t as never} language="en" />)
    await flush()
    await act(async () => { byId(tree, "account-revoke-others").props.onPress() }); await flush()
    expect(mocks.apiFetch).toHaveBeenCalledTimes(1)
  })
})
