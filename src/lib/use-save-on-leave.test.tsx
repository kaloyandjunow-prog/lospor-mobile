import React, { useEffect, useRef } from "react"
import { act } from "react-test-renderer"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { render } from "@/test/render"
import { useSaveOnLeave } from "./use-save-on-leave"

const saved = vi.fn()
function Form({ value }: { value: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useSaveOnLeave(timer, () => saved(value))
  useEffect(() => {
    timer.current = setTimeout(() => { timer.current = null; saved(value) }, 900)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [value])
  return null
}

beforeEach(() => { vi.useFakeTimers(); saved.mockReset() })
afterEach(() => { vi.useRealTimers() })

it("sends the last change when the screen is left before its pause is over", async () => {
  let tree!: ReturnType<typeof render>
  await act(async () => { tree = render(<Form value="a" />) })
  await act(async () => { tree.update(<Form value="ab" />) })
  await act(async () => { tree.unmount() })
  vi.advanceTimersByTime(5_000)
  expect(saved.mock.calls).toEqual([["ab"]])
})

it("sends nothing twice once the pause is over", async () => {
  let tree!: ReturnType<typeof render>
  await act(async () => { tree = render(<Form value="a" />) })
  vi.advanceTimersByTime(900)
  await act(async () => { tree.unmount() })
  expect(saved.mock.calls).toEqual([["a"]])
})
