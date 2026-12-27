import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

import { render } from "@/test/render"
import type { ActiveFluid, LogEvent } from "./intraop-log-event"
import { useFluidEntry } from "./use-fluid-entry"
import type { FluidConflictCheck } from "./fluid-conflict-question"

type FluidEntryHook = ReturnType<typeof useFluidEntry>

function setup(running: ActiveFluid[] = [], ask?: FluidConflictCheck["ask"], askSameBag?: FluidConflictCheck["askSameBag"]) {
  let result: FluidEntryHook | null = null
  let activeFluids: ActiveFluid[] = [...running]
  const save = vi.fn(async (
    partial: Omit<LogEvent, "id" | "ts">,
    tsOverride?: string | { rowTs: string | null },
  ): Promise<LogEvent> => ({
    id: "saved",
    ts: typeof tsOverride === "string" ? tsOverride : "2026-08-02T08:00:00.000Z",
    ...partial,
  }))
  const setActiveFluids = (updater: (previous: ActiveFluid[]) => ActiveFluid[]) => {
    activeFluids = updater(activeFluids)
  }

  function Harness() {
    // The row stamp as the screen resolves it: a row time stays, no row is "now".
    result = useFluidEntry(save, () => {}, setActiveFluids, rowTs => rowTs ?? "2026-08-02T09:00:00.000Z",
      ask ? { running: activeFluids, ask, askSameBag } : undefined)
    return null
  }

  render(<Harness />)
  return {
    get hook(): FluidEntryHook {
      if (!result) throw new Error("Hook not rendered")
      return result
    },
    save,
    activeFluids: () => activeFluids,
  }
}

describe("a fluid bolus (sheet mode Bolus)", () => {
  const pick = (harness: ReturnType<typeof setup>, ml: string) => {
    act(() => {
      harness.hook.openFluid("2026-08-02T08:00:00.000Z")
      harness.hook.setFlFluid({ name: "Ringer", cat: "Crystalloids", color: "#06b6d4" })
      harness.hook.setFlEntryMode("BOLUS")
      harness.hook.setFlBolus(ml)
    })
    act(() => harness.hook.confirmFluid())
  }
  const running = (fluidEntryMode: "VOLUME" | "RATE"): ActiveFluid => ({
    fluidId: "f1", name: "Ringer", category: "Crystalloids", color: "#06b6d4", volume: "500", bagVolumeMl: 500, fluidEntryMode, rate: "100", startTs: "2026-08-02T07:30:00.000Z",
  })

  it("is saved once, whole, and nothing starts to run", () => {
    const harness = setup()
    pick(harness, "100")
    expect(harness.save).toHaveBeenCalledTimes(1)
    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({ type: "fluid_start", bolus: true, bagVolumeMl: 100, fluidEntryMode: "VOLUME" }), "2026-08-02T08:00:00.000Z")
    expect(harness.activeFluids()).toEqual([])
    expect(harness.hook.flOpen).toBe(false)
  })

  it("asks nothing beside a rate, and leaves the rate running", () => {
    const ask = vi.fn(), askSameBag = vi.fn()
    const harness = setup([running("RATE")], ask, askSameBag)
    pick(harness, "250")
    expect(ask).not.toHaveBeenCalled()
    expect(askSameBag).not.toHaveBeenCalled()
    expect(harness.activeFluids()).toEqual([running("RATE")])
    expect(harness.save).toHaveBeenCalledTimes(1)
  })

  it("asks whether it is from the bag that hangs, and records the answer", () => {
    const askSameBag = vi.fn()
    const harness = setup([running("VOLUME")], vi.fn(), askSameBag)
    pick(harness, "100")
    expect(harness.save).not.toHaveBeenCalled()
    act(() => askSameBag.mock.calls[0]![1](true))
    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({ bolus: true, fromRunningBag: true }), expect.any(String))
  })

  it("needs a volume", () => {
    const harness = setup()
    pick(harness, "0")
    expect(harness.save).not.toHaveBeenCalled()
  })
})

describe("useFluidEntry", () => {
  it("persists a bag as volume without losing its planned bag amount", () => {
    const harness = setup()
    act(() => {
      harness.hook.openFluid("2026-08-02T08:00:00.000Z")
      harness.hook.setFlFluid({ name:"Plasma-Lyte", cat:"Crystalloids", color:"#06b6d4" })
      harness.hook.setFlVol("500")
      harness.hook.setFlEntryMode("VOLUME")
    })
    act(() => harness.hook.confirmFluid())

    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({
      type:"fluid_start",
      fluidEntryMode:"VOLUME",
      volume:"500",
      bagVolumeMl:500,
      rate:undefined,
    }), "2026-08-02T08:00:00.000Z")
    expect(harness.activeFluids()[0]).toMatchObject({
      fluidEntryMode:"VOLUME",
      bagVolumeMl:500,
      volume:"500",
    })
  })

  it("persists a rate separately and never treats mL/h as volume", () => {
    const harness = setup()
    act(() => {
      harness.hook.openFluid("2026-08-02T08:00:00.000Z")
      harness.hook.setFlFluid({ name:"Ringer", cat:"Crystalloids", color:"#06b6d4" })
      harness.hook.setFlEntryMode("RATE")
      harness.hook.setFlRate("70")
    })
    act(() => harness.hook.confirmFluid())

    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({
      type:"fluid_start",
      fluidEntryMode:"RATE",
      rate:"70",
      unit:"mL/h",
      volume:"",
      bagVolumeMl:undefined,
    }), "2026-08-02T08:00:00.000Z")
    expect(harness.activeFluids()[0]).toMatchObject({
      fluidEntryMode:"RATE",
      initialRate:"70",
      rate:"70",
      volume:"",
    })
  })

  it("persists the selected fluid route and effective-rule provenance", () => {
    const harness = setup()
    act(() => {
      harness.hook.openFluid("2026-08-02T08:00:00.000Z")
      harness.hook.setFlFluid({ name:"Ringer", cat:"Crystalloids", color:"#06b6d4" })
      harness.hook.setFlVol("250")
      harness.hook.setFlEntryMode("VOLUME")
      harness.hook.setFlRoute("IO")
      harness.hook.setFlRule({
        ruleKey:"PEDIATRIC_FLUID_PROFILE:RINGER:0-6574",
        ruleVersion:"pediatric-fluid.v1",
        sourceIds:["rule:ringer"],
      })
    })
    act(() => harness.hook.confirmFluid())

    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({
      type:"fluid_start",
      drugRoute:"IO",
      clinicalRuleKey:"PEDIATRIC_FLUID_PROFILE:RINGER:0-6574",
      clinicalRuleVersion:"pediatric-fluid.v1",
      clinicalRuleSourceIds:["rule:ringer"],
    }), "2026-08-02T08:00:00.000Z")
  })

  it("sends the clinician's partial-bag amount on fluid_end", () => {
    const harness = setup()
    const fluid: ActiveFluid = {
      fluidId:"bag-1",
      name:"Saline",
      category:"Crystalloids",
      volume:"500",
      bagVolumeMl:500,
      color:"#06b6d4",
      fluidEntryMode:"VOLUME",
      startTs:"2026-08-02T08:00:00.000Z",
    }
    act(() => harness.hook.openFluidEnd(fluid))
    act(() => harness.hook.confirmFluidEnd(175))

    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({
      type:"fluid_end",
      fluidId:"bag-1",
      fluidEntryMode:"VOLUME",
      administeredVolumeMl:175,
      volume:"175",
    }), expect.any(String))
  })

  describe("another fluid of the same kind already running (web parity)", () => {
    const ringer: ActiveFluid = {
      fluidId:"bag-ringer", name:"Ringer", category:"Crystalloids", volume:"500", bagVolumeMl:500,
      color:"#06b6d4", fluidEntryMode:"VOLUME", startTs:"2026-08-02T07:00:00.000Z",
    }
    function startSaline(harness: ReturnType<typeof setup>, row = "2026-08-02T08:00:00.000Z") {
      act(() => {
        harness.hook.openFluid(row)
        harness.hook.setFlFluid({ name:"Saline", cat:"Crystalloids", color:"#0ea5e9" })
        harness.hook.setFlVol("1000")
      })
      act(() => harness.hook.confirmFluid())
    }
    const starts = (harness: ReturnType<typeof setup>) => harness.save.mock.calls.filter(([event]) => event.type === "fluid_start")

    it("asks before starting, and Run in parallel starts it with the first still running", () => {
      let choose: Parameters<FluidConflictCheck["ask"]>[1] | null = null
      const ask = vi.fn<FluidConflictCheck["ask"]>((_existing, options) => { choose = options })
      const harness = setup([ringer], ask)
      startSaline(harness)
      expect(ask).toHaveBeenCalledWith(ringer, expect.anything())
      expect(starts(harness)).toHaveLength(0)
      act(() => choose!.parallel())
      expect(starts(harness)).toHaveLength(1)
      expect(harness.activeFluids().map(fluid => fluid.name)).toEqual(["Ringer", "Saline"])
    })

    it("Stop first ends the running bag with what went in, at the new start, and then starts the new one", () => {
      let choose: Parameters<FluidConflictCheck["ask"]>[1] | null = null
      const harness = setup([ringer], (_existing, options) => { choose = options })
      startSaline(harness)
      act(() => choose!.stopFirst())
      expect(harness.hook.flEndTarget?.fluidId).toBe("bag-ringer")
      expect(starts(harness)).toHaveLength(0)
      act(() => harness.hook.confirmFluidEnd(300))
      const calls = harness.save.mock.calls.map(([event, ts]) => [event.type, ts, event.administeredVolumeMl])
      expect(calls).toEqual([
        ["fluid_end", "2026-08-02T08:00:00.000Z", 300],
        ["fluid_start", "2026-08-02T08:00:00.000Z", undefined],
      ])
      expect(harness.activeFluids().map(fluid => fluid.name)).toEqual(["Saline"])
    })

    it("closing the stop sheet starts nothing, and a later ordinary stop does not start it either", () => {
      let choose: Parameters<FluidConflictCheck["ask"]>[1] | null = null
      const harness = setup([ringer], (_existing, options) => { choose = options })
      startSaline(harness)
      act(() => choose!.stopFirst())
      act(() => harness.hook.setFlEndOpen(false))
      act(() => harness.hook.openFluidEnd(ringer))
      act(() => harness.hook.confirmFluidEnd())
      expect(starts(harness)).toHaveLength(0)
    })

    it("does not ask about a fluid of another kind, or one charted to start after this one", () => {
      const ask = vi.fn<FluidConflictCheck["ask"]>()
      const colloid = { ...ringer, fluidId:"bag-colloid", name:"Gelofusine", category:"Colloids" }
      const later = { ...ringer, fluidId:"bag-later", startTs:"2026-08-02T08:30:00.000Z" }
      const harness = setup([colloid, later], ask)
      startSaline(harness)
      expect(ask).not.toHaveBeenCalled()
      expect(starts(harness)).toHaveLength(1)
    })
  })

  it("uses the shared end-case timestamp and actual-volume override for a direct stop", async () => {
    const harness = setup()
    const fluid: ActiveFluid = {
      fluidId:"bag-end-case",
      name:"Saline",
      category:"Crystalloids",
      volume:"500",
      bagVolumeMl:500,
      color:"#06b6d4",
      fluidEntryMode:"VOLUME",
      startTs:"2026-08-02T08:00:00.000Z",
    }

    await act(async () => {
      await harness.hook.stopFluidDirect(fluid, {
        endTs:"2026-08-02T09:15:00.000Z",
        administeredVolumeMl:175,
      })
    })

    expect(harness.save).toHaveBeenCalledWith(expect.objectContaining({
      type:"fluid_end",
      fluidId:"bag-end-case",
      fluidEntryMode:"VOLUME",
      administeredVolumeMl:175,
      volume:"175",
    }), "2026-08-02T09:15:00.000Z")
  })
})
