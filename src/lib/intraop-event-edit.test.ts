import { describe, expect, it } from "vitest"
import type { LogEvent } from "./intraop-log-event"
import { applyIntraopEventEdit, intraopEventEditDraft } from "./intraop-event-edit"
import { instantWithinCase } from "@lospor/core/time-entry"

const ev = (event: Partial<LogEvent>): LogEvent => event as LogEvent

describe("intraopEventEditDraft", () => {
  it("initializes dose for drugs and leaves non-drug dose empty", () => {
    const ts = new Date(2026, 0, 1, 8, 5).toISOString()
    expect(intraopEventEditDraft(ev({ type: "drug", ts, dose: "100" }))).toEqual({ dose: "100", time: "08:05" })
    expect(intraopEventEditDraft(ev({ type: "clinical_event", ts }))).toEqual({ dose: "", time: "08:05" })
  })
})

describe("applyIntraopEventEdit", () => {
  it("updates drug dose and local time for the selected event", () => {
    const original = new Date(2026, 0, 1, 8, 0)
    const other = ev({ id: "other", type: "drug", ts: original.toISOString(), dose: "50" })
    const edited = ev({
      id: "edit",
      type: "drug",
      ts: original.toISOString(),
      dose: "100",
      drugRoute: "EPIDURAL",
      concentration: "0.5%",
      formulation: "HYPERBARIC",
      clinicalRuleKey: "PED_BUPIVACAINE",
      clinicalRuleVersion: "2",
      clinicalRuleSourceIds: ["source-a"],
    })

    const next = applyIntraopEventEdit([other, edited], "edit", "09:15", "125")

    expect(next[0]).toBe(other)
    expect(next[1]).toMatchObject({
      id: "edit",
      dose: "125",
      drugRoute: "EPIDURAL",
      concentration: "0.5%",
      formulation: "HYPERBARIC",
      clinicalRuleKey: "PED_BUPIVACAINE",
      clinicalRuleVersion: "2",
      clinicalRuleSourceIds: ["source-a"],
    })
    expect(new Date(next[1].ts).getHours()).toBe(9)
    expect(new Date(next[1].ts).getMinutes()).toBe(15)
  })

  it("updates time without adding dose for non-drug events", () => {
    const original = new Date(2026, 0, 1, 8, 0)
    const [next] = applyIntraopEventEdit([
      ev({ id: "event", type: "clinical_event", ts: original.toISOString(), label: "Hypotension" }),
    ], "event", "10:30", "999")

    expect(next).not.toHaveProperty("dose")
    expect(new Date(next.ts).getHours()).toBe(10)
    expect(new Date(next.ts).getMinutes()).toBe(30)
  })

  it("keeps the original timestamp when edit time is invalid", () => {
    const original = ev({ id: "event", type: "clinical_event", ts: new Date(2026, 0, 1, 8, 0).toISOString() })
    expect(applyIntraopEventEdit([original], "event", "bad", "")[0].ts).toBe(original.ts)
  })
})

describe("applyIntraopEventEdit around midnight (10.9.0)", () => {
  // A case that began at 23:50 UTC; "now" is 00:20 the next day.
  const START = new Date("2026-11-01T23:50:00.000Z")
  const NOW = new Date("2026-11-02T00:20:00.000Z")
  const instantOf = (hhmm: string) => {
    const [hour, minute] = hhmm.split(":").map(Number)
    return instantWithinCase({ hour: hour!, minute: minute! }, { timeZone: "UTC", startedAt: START, now: NOW })?.toISOString() ?? null
  }
  const event = ev({ id: "e", type: "drug", ts: "2026-11-02T00:10:00.000Z", dose: "50" })

  it("moves an event from after midnight to the evening before it, not a day on", () => {
    const [next] = applyIntraopEventEdit([event], "e", "23:58", "50", instantOf)
    expect(next!.ts).toBe("2026-11-01T23:58:00.000Z")
  })
  it("keeps a time after midnight on the next day", () => {
    const [next] = applyIntraopEventEdit([event], "e", "00:05", "50", instantOf)
    expect(next!.ts).toBe("2026-11-02T00:05:00.000Z")
  })
  it("leaves the event where it was for a time before the case started", () => {
    const [next] = applyIntraopEventEdit([event], "e", "23:40", "50", instantOf)
    expect(next!.ts).toBe(event.ts)
  })
})

describe("the editor's time in the case zone (10.9.0)", () => {
  it("opens on the entry's time on the hospital's clock, whatever the phone's zone", async () => {
    const { intraopEventEditDraft } = await import("./intraop-event-edit")
    const event = { id: "d", ts: "2026-10-15T21:50:00.000Z", type: "drug", name: "Fentanyl", dose: "50" } as never
    expect(intraopEventEditDraft(event, "Europe/Sofia").time).toBe("00:50")
    expect(intraopEventEditDraft(event, "America/New_York").time).toBe("17:50")
  })
})

describe("an arrest dose edited by hand (10.9.0)", () => {
  it("loses its approximate mark when its time changes, and keeps it when only the dose does", () => {
    const dose = { id: "arrest-dose-epinephrine-arr-1", ts: "2026-11-02T10:00:00.000Z", type: "drug", name: "Epinephrine / Adrenaline", dose: "1", unit: "mg", timeApproximate: true } as LogEvent
    const retimed = applyIntraopEventEdit([dose], dose.id, "10:03", "1", () => "2026-11-02T10:03:00.000Z")[0]!
    expect(retimed.timeApproximate).toBeUndefined()
    expect(retimed.ts).toBe("2026-11-02T10:03:00.000Z")
    const sameTime = applyIntraopEventEdit([dose], dose.id, "10:00", "2", () => "2026-11-02T10:00:00.000Z")[0]!
    expect(sameTime.timeApproximate).toBe(true)
    expect(sameTime.dose).toBe("2")
  })
})
