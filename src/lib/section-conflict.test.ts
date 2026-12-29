import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ records: [] as Record<string, unknown>[], settle: vi.fn() }))
vi.mock("@/lib/api", () => ({ apiJson: vi.fn(async () => state.records.length > 1 ? state.records.shift() : state.records[0]) }))
vi.mock("@/lib/autosave-manager", () => ({ autosaveManager: { settleConflict: state.settle } }))

import { settleSectionConflict } from "./section-conflict"
import { answerConflict, currentConflictQuestion, handleConflict, onSectionSettled, setConflictHandler, type SettledSection } from "./section-conflict-store"

const conflict = (mine: Record<string, unknown>, base: Record<string, unknown>) =>
  ({ caseId: "c1", section: "intraop", localPayload: mine, base, baseUpdatedAt: 3, serverUpdatedAt: 4 }) as never
const settled: SettledSection[] = []
onSectionSettled(item => settled.push(item))

beforeEach(() => {
  settled.length = 0
  state.settle.mockReset().mockResolvedValue({ result: "saved" })
  state.records = [{ intraop: { bloodLossMl: 300, urineMl: 50, syncRevision: 4 } }]
})

describe("the question about a field changed on two devices", () => {
  it("is not asked when the changes are of different fields", async () => {
    await expect(settleSectionConflict(conflict({ urineMl: 80 }, { urineMl: 50 }), "bg")).resolves.toEqual({ result: "saved" })
    expect(currentConflictQuestion()).toBeNull()
    expect(state.settle.mock.calls[0][1]).toMatchObject({ resolved: { urineMl: 80 }, revision: 4 })
  })

  it("names both values and keeps the other one when so answered", async () => {
    const done = settleSectionConflict(conflict({ bloodLossMl: 150 }, { bloodLossMl: 100 }), "bg")
    await vi.waitFor(() => expect(currentConflictQuestion()).not.toBeNull())
    const question = currentConflictQuestion()!
    expect(question).toMatchObject({
      message: "Междувременно от друго устройство е записано: кръвозагуба 300 mL. Да остане 300 mL или да се запише 150 mL?",
      keep: "Остави 300 mL", replace: "Запиши 150 mL",
    })
    answerConflict("keep")
    await done
    expect(state.settle.mock.calls[0][1]).toMatchObject({ resolved: {}, server: { bloodLossMl: 300 } })
    expect(settled[0]).toMatchObject({ fields: ["bloodLossMl"], record: { intraop: { bloodLossMl: 300 } } })
  })

  it("records this phone's value when so answered", async () => {
    const done = settleSectionConflict(conflict({ bloodLossMl: 150 }, { bloodLossMl: 100 }), "en")
    await vi.waitFor(() => expect(currentConflictQuestion()).not.toBeNull())
    answerConflict("replace")
    await done
    expect(state.settle.mock.calls[0][1]).toMatchObject({ resolved: { bloodLossMl: 150 } })
  })

  it("looks again when the case changed while it was being answered", async () => {
    state.records.push({ intraop: { bloodLossMl: 100, urineMl: 60, syncRevision: 5 } })
    state.settle.mockResolvedValueOnce({ result: "conflict", conflict: { localPayload: { urineMl: 80 }, base: { urineMl: 60 } } })
    await settleSectionConflict(conflict({ urineMl: 80 }, { urineMl: 50 }), "bg")
    expect(state.settle).toHaveBeenCalledTimes(2)
    expect(state.settle.mock.calls[1][1]).toMatchObject({ revision: 5 })
  })

  it("is settled once for two saves of the same section, and not at all without a handler", async () => {
    expect(await handleConflict(conflict({}, {}))).toBeNull()
    const handler = vi.fn(async () => ({ result: "saved" }) as never)
    setConflictHandler(handler)
    await Promise.all([handleConflict(conflict({}, {})), handleConflict(conflict({}, {}))])
    expect(handler).toHaveBeenCalledTimes(1)
    setConflictHandler(null)
  })
})
