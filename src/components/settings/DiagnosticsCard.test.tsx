import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ t: (key: string) => key, language: "bg" }) }))
vi.mock("@/lib/api", () => ({ API_BASE: "" }))
import { render } from "@/test/render"
import { DiagnosticsCard, withProfile } from "./DiagnosticsCard"

const cookieSession = { hasToken: false, expired: false, queuedSaves: 0 }

describe("diagnostics of a browser session", () => {
  it("takes who is signed in from the profile, and leaves out an expiry nobody can read", () => {
    const diag = withProfile(cookieSession, { id: "u1", role: "MEMBER", institution: { id: "i1", name: "МБАЛ", city: "" } })
    expect(diag).toMatchObject({ userId: "u1", role: "MEMBER", institution: "МБАЛ" })
    const shown = JSON.stringify(render(<DiagnosticsCard diag={diag} refreshDiagnostics={async () => {}} retryQueuedSaves={async () => {}} />).toJSON())
    expect(shown).toContain("МБАЛ")
    expect(shown).not.toContain("diagExpires")
    expect(shown).not.toContain("diagUnknown")
  })
})
