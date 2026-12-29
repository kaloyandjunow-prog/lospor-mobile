import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

const api = vi.hoisted(() => ({ apiJson: vi.fn() }))
vi.mock("@/lib/api", () => ({ apiJson: api.apiJson }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ t: (key: string) => key, language: "en" }) }))

import { isTypedMedication } from "@lospor/core/preop-orders"
import { render } from "@/test/render"
import { SearchTagInput, type TagItem } from "./SearchTagInput"

/**
 * A current medication not in the list, typed as written (10.6.0): offered as
 * the dropdown's last row only where the hospital allows it.
 */
const freeTextRow = { label: (typed: string) => `Add "${typed}"`, typedMark: "typed", isTyped: (item: TagItem) => isTypedMedication(item) }

function field(onChange: (items: TagItem[]) => void, withRow: boolean, value: TagItem[] = []) {
  return render(
    <SearchTagInput label="Medications" kind="medication" endpoint="/api/search/drugs" value={value} onChange={onChange}
      freeTextRow={withRow ? freeTextRow : undefined} />,
  )
}

async function type(tree: ReturnType<typeof render>, text: string) {
  const input = tree.root.findAll(node => typeof node.props?.onChangeText === "function")[0]
  vi.useFakeTimers()
  act(() => { input.props.onChangeText(text) })
  await act(async () => { await vi.advanceTimersByTimeAsync(400) })
  vi.useRealTimers()
}

const typedRow = (tree: ReturnType<typeof render>) => tree.root.findAll(node => node.props?.testID === "search-tag-typed-row" && typeof node.props?.onPress === "function")

describe("typing a medication that is not in the list", () => {
  it("adds the typed text from the last row", async () => {
    api.apiJson.mockResolvedValue([])
    const onChange = vi.fn()
    const tree = field(onChange, true)
    await type(tree, "Билков чай")
    act(() => { typedRow(tree)[0].props.onPress() })
    expect(onChange).toHaveBeenCalledWith([{ code: "Билков чай", label: "Билков чай", typed: true }])
  })

  it("marks a typed chip, not a drug from the list", () => {
    const tree = field(() => {}, true, [{ code: "Билков чай", label: "Билков чай" }, { code: "C07AB07", label: "Bisoprolol", atcCode: "C07AB07" } as TagItem])
    const text = JSON.stringify(tree.toJSON())
    expect(text).toContain("Билков чай · typed")
    expect(text).not.toContain("Bisoprolol · typed")
  })

  it("offers no typed row where the hospital has not allowed it", async () => {
    api.apiJson.mockResolvedValue([])
    const tree = field(() => {}, false)
    await type(tree, "Билков чай")
    expect(typedRow(tree)).toHaveLength(0)
  })
})

describe("typed text with commas (10.9.2)", () => {
  it("each part before a comma becomes its own pill, and the rest stays in the box", async () => {
    api.apiJson.mockResolvedValue([])
    const onChange = vi.fn()
    const tree = field(onChange, true)
    await type(tree, "Хипертония, Диабет тип 2, Астм")
    expect(onChange).toHaveBeenCalledWith([
      { code: "Хипертония", label: "Хипертония", typed: true },
      { code: "Диабет тип 2", label: "Диабет тип 2", typed: true },
    ])
    expect(tree.root.findAll(node => typeof node.props?.onChangeText === "function")[0].props.value).toBe("Астм")
  })

  it("a decimal comma is part of the text, not a separator", async () => {
    api.apiJson.mockResolvedValue([])
    const onChange = vi.fn()
    const tree = field(onChange, true)
    await type(tree, "Аспирин 0,5 g")
    expect(onChange).not.toHaveBeenCalled()
  })

  it("splits nothing where typing as written is not allowed", async () => {
    api.apiJson.mockResolvedValue([])
    const onChange = vi.fn()
    const tree = field(onChange, false)
    await type(tree, "a, b, c")
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("Enter on the keyboard adds what the web's Enter adds (10.10.x)", () => {
  const submit = (tree: ReturnType<typeof render>) => {
    const input = tree.root.findAll(node => typeof node.props?.onSubmitEditing === "function")[0]!
    act(() => { input.props.onSubmitEditing() })
  }

  it("adds the typed text where the hospital allows it and nothing was found", async () => {
    api.apiJson.mockResolvedValue([])
    const onChange = vi.fn()
    const tree = field(onChange, true)
    await type(tree, "Hypertension stage 2")
    submit(tree)
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ label: "Hypertension stage 2", typed: true })])
  })

  it("adds the first result when there is one, as on the web", async () => {
    api.apiJson.mockResolvedValue([{ inn: "Ramipril", atcCode: "C09AA05" }])
    const onChange = vi.fn()
    const tree = field(onChange, true)
    await type(tree, "rami")
    submit(tree)
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ code: "C09AA05", label: "Ramipril" })])
  })

  it("adds nothing typed where the hospital has not allowed it", async () => {
    api.apiJson.mockResolvedValue([])
    const onChange = vi.fn()
    const tree = field(onChange, false)
    await type(tree, "Something unknown")
    submit(tree)
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("entries shown elsewhere, and the list after a choice", () => {
  it("does not repeat the entries as chips", () => {
    const value = [{ code: "I10", label: "Hypertension" }]
    const shown = (hideTags: boolean) => JSON.stringify(render(<SearchTagInput kind="icd10" endpoint="/x" label="L" value={value} onChange={() => {}} hideTags={hideTags} />).toJSON())
    expect(shown(false)).toContain("Hypertension")
    expect(shown(true)).not.toContain("Hypertension")
  })
  it("closes the list once an entry is added", async () => {
    api.apiJson.mockResolvedValue([])
    const tree = field(() => {}, true)
    await type(tree, "Билков чай")
    act(() => { typedRow(tree)[0].props.onPress() })
    expect(JSON.stringify(tree.toJSON())).not.toContain("typeAtLeast2")
  })
})
