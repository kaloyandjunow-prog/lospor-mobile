import React from "react"
import { act } from "react-test-renderer"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const state = vi.hoisted(() => ({ version: {} as Record<string, unknown>, poll: null as null | (() => Promise<void>) }))
vi.mock("@/lib/api", () => ({ apiJson: vi.fn(async () => state.version) }))
vi.mock("@/lib/use-single-flight-refresh", () => ({ useSingleFlightRefresh: (refresh: () => Promise<void>, input: { enabled: boolean }) => { state.poll = input.enabled ? refresh : null } }))

import { useReloadWhenCaseChanges } from "./use-case-version"

const reload = vi.fn()
function Screen({ loaded }: { loaded: boolean }) { useReloadWhenCaseChanges("c1", loaded, reload); return null }

describe("a screen that only shows the case", () => {
  beforeEach(() => { reload.mockClear(); state.version = { intraopRevision: 1 } })

  it("reads it again when it changed elsewhere, and only then", async () => {
    const tree = render(<Screen loaded={false} />)
    expect(state.poll).toBeNull()
    await act(async () => { tree.update(<Screen loaded />) })
    await act(async () => { await state.poll!() })
    expect(reload).not.toHaveBeenCalled()
    state.version = { intraopRevision: 2 }
    await act(async () => { await state.poll!() })
    await act(async () => { await state.poll!() })
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
