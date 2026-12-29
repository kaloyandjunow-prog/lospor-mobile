import { useCallback, useEffect, useRef, useState } from "react"
import { mergeNoteText } from "@lospor/core/edit-conflict"
import { apiFetch, apiJson } from "@/lib/api"
import { askConflict } from "@/lib/section-conflict-store"
import { refusalReason } from "@/lib/server-message"

/** What the API keeps of a case note (it trims to this length). */
export const CASE_NOTES_MAX = 1000
const RETRY_MS = 15_000

type CaseNotes = { notes?: string | null; status?: string; finalizedAt?: string | null }
type Words = { failed: string; question: string; keep: string; replace: string }

/**
 * The case's notes, saved a moment after typing stops. One text for the whole case, so before it is written it is
 * compared with what the server holds (10.21.1): what each side added stays, and where both changed the same text the
 * person is asked. No text (null) until the notes are read: a blank box after a failed read was saved over them.
 */
export function useCaseNotes(caseId: string, words: Words) {
  const [notes, setNotes] = useState<string | null>(null)
  const [readOnly, setReadOnly] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<string | null>(null)
  const text = useRef("")
  const known = useRef("")
  const latestWords = useRef(words)
  latestWords.current = words
  const show = useCallback((value: string) => { text.current = value; setNotes(value) }, [])

  useEffect(() => {
    let live = true
    let again: ReturnType<typeof setTimeout> | null = null
    const load = () => {
      apiJson<CaseNotes>(`/api/cases/${caseId}`)
        .then(data => {
          if (!live) return
          known.current = (data.notes ?? "").trim()
          show(data.notes ?? "")
          setReadOnly(data.status === "COMPLETE" || data.status === "CANCELLED" || !!data.finalizedAt)
        })
        .catch(() => { if (live) again = setTimeout(load, RETRY_MS) })
    }
    load()
    return () => { live = false; if (again) clearTimeout(again) }
  }, [caseId, show])

  const write = useCallback(async (value: string) => {
    const response = await apiFetch(`/api/cases/${caseId}`, { method: "PATCH", body: JSON.stringify({ notes: value }) })
    setError(response.ok ? null : (await refusalReason(response)) ?? latestWords.current.failed)
    return response.ok
  }, [caseId])

  const save = useCallback(async (value: string) => {
    try {
      const stored = (await apiJson<CaseNotes>(`/api/cases/${caseId}`)).notes ?? ""
      // Typed on while it was read: the newer text has its own save coming.
      if (text.current !== value) return
      let kept = mergeNoteText({ known: known.current, mine: value, stored, max: CASE_NOTES_MAX })
      if (kept === null) {
        const { question, keep, replace } = latestWords.current
        const answer = await askConflict({ message: question.replace("{text}", stored), keep, replace })
        if (answer === null) return
        kept = answer === "keep" ? stored : text.current
        known.current = stored.trim()
        value = text.current
      }
      if (kept !== stored && !await write(kept)) return
      setError(null)
      // Typed on while it was saved: the next save compares with the copy that text was made on.
      if (kept !== value && text.current !== value) return
      known.current = kept.trim()
      if (kept !== value) show(kept)
    } catch {
      setError(latestWords.current.failed)
    }
  }, [caseId, show, write])

  const change = useCallback((typed: string) => {
    const value = typed.slice(0, CASE_NOTES_MAX)
    show(value)
    if (timer.current) clearTimeout(timer.current)
    pending.current = value
    timer.current = setTimeout(() => {
      timer.current = null
      pending.current = null
      void save(value)
    }, 800)
  }, [save, show])

  // Another tab or screen within that moment: the last words are sent, not dropped.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const value = pending.current
    pending.current = null
    if (value !== null) void write(value).catch(() => {})
  }, [write])

  return { notes, readOnly, error, change }
}
