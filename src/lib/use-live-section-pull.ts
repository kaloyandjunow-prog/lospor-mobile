import { useEffect, useRef } from "react"
import { TextInput } from "react-native"
import { withUnfinishedInstructions } from "@lospor/core/preop-orders"
import { differingFieldKeys } from "@lospor/core/sync"
import { apiJson } from "@/lib/api"
import { autosaveManager } from "@/lib/autosave-manager"
import { onCaseActivityFreshFields } from "@/lib/case-activity-store"
import { onSectionSettled } from "@/lib/section-conflict-store"
import { useCaseVersion } from "@/lib/use-case-version"

type Part = "preop" | "postop"
type Values = Record<string, unknown>
type SavedSection = Values & { syncRevision?: number | null; updatedAt?: string | null }
type CaseRecord = { clinicalMode?: "ADULT" | "PEDIATRIC"; preop?: SavedSection | null; postop?: SavedSection | null }

export type LiveSectionForm = {
  getValues: () => Values
  setValue: (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void
  /** The section payload these form values save as: what the autosave sends. */
  payloadOf: (values: Values) => Values
  /** The form values for a saved section, as the screen loads them. */
  toForm: (saved: SavedSection, clinicalMode: "ADULT" | "PEDIATRIC") => Values
  /** After a colleague's change is in the form (the screen's own "last saved" marker, say). */
  afterTakeIn?: (values: Values) => void
}

/** How often a waiting pull looks again (a local check; the case is read only once the screen is quiet). */
export const LIVE_PULL_RETRY_MS = 2_000
/** How long after the last tap or key the screen still counts as in use. */
export const FORM_QUIET_MS = 3_000

/** A release may never be heard (a system gesture, the app sent to the background): a press is honoured this long. */
export const FORM_MAX_HOLD_MS = 15_000

let lastActive = 0
let pressed = false
let heldSince = 0
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  const touch = () => { lastActive = Date.now() }
  window.addEventListener("pointerdown", () => { pressed = true; heldSince = Date.now(); touch() }, true)
  window.addEventListener("pointerup", () => { pressed = false; touch() }, true)
  window.addEventListener("pointercancel", () => { pressed = false; touch() }, true)
  window.addEventListener("keydown", touch, true)
}

/**
 * A finger on the screen: the native app has no page to listen on, so the app's root view reports touches here
 * (the one that already feeds the idle sign-out). Without it, a colleague's change could replace values under an
 * open picker or sheet whose choice is not yet made.
 */
export function noteFormTouch(down: boolean) {
  pressed = down
  if (down) heldSince = Date.now()
  lastActive = Date.now()
}

function cursorInABox(): boolean {
  if (typeof document !== "undefined" && document.activeElement) {
    const active = document.activeElement
    if (active.matches("textarea, [contenteditable='true']")) return true
    if (active instanceof HTMLInputElement) return !["checkbox", "radio", "button", "submit", "range"].includes(active.type)
    return false
  }
  const state = (TextInput as unknown as { State?: { currentlyFocusedInput?: () => unknown } }).State
  return !!state?.currentlyFocusedInput?.()
}

/** The person at this screen is in the middle of something: a press, a tap or key just now, or typing. */
export function formLooksBusy(now = Date.now()): boolean {
  return (pressed && now - heldSince < FORM_MAX_HOLD_MS) || now - lastActive < FORM_QUIET_MS || cursorInABox()
}

/** For tests: forget what was tapped. */
export function resetFormActivityForTests() {
  pressed = false
  heldSince = 0
  lastActive = 0
}

/**
 * An open preop or postop form takes in what a colleague changed in it (10.15.0): at once where
 * editing cues are on, and otherwise at the next look at the case's version (use-case-version, every 15 s).
 *
 * It never writes and never decides between two versions of a field. It waits until everything typed here has
 * been saved and the person is not in the middle of something, then reads the case and fills in the fields that
 * differ. The case is read again if this screen saved meanwhile. The confirmed copy and revision move with it, so
 * the next save sends only what is typed after.
 */
export function useLiveSectionPull(caseId: string | null | undefined, part: Part, form: LiveSectionForm, enabled = true) {
  const formRef = useRef(form)
  useEffect(() => { formRef.current = form })
  const changedRef = useRef<() => void>(() => {})
  useCaseVersion(caseId, version => {
    const revision = version[`${part}Revision`]
    if (caseId && revision != null && revision !== autosaveManager.getRevision(caseId, part)) changedRef.current()
  }, enabled)
  useEffect(() => {
    if (!caseId || !enabled) return
    let timer: ReturnType<typeof setTimeout> | null = null
    let stopped = false
    // One read at a time: a change that arrives while one is under way is read after it, not alongside it.
    let running = false
    let again = false
    const attempt = async () => {
      timer = null
      if (stopped || running) return
      running = true
      again = false
      const done = await pullSectionOnce(caseId, part, formRef.current).catch(() => "busy" as const)
      running = false
      if (stopped) return
      if (done === "done" && !again) return
      timer = setTimeout(() => { void attempt() }, done === "done" ? 0 : LIVE_PULL_RETRY_MS)
    }
    const off = onCaseActivityFreshFields(caseId, changedPart => {
      if (changedPart !== part) return
      if (running) again = true
      else if (!timer) void attempt()
    })
    changedRef.current = () => { if (!running && !timer) void attempt() }
    const offSettled = onSectionSettled(settled => {
      if (settled.caseId === caseId && settled.section === part) takeInSettled(caseId, part, formRef.current, settled.record, settled.fields)
    })
    return () => {
      stopped = true
      offSettled()
      changedRef.current = () => {}
      off()
      if (timer) clearTimeout(timer)
    }
  }, [caseId, part, enabled, formRef])
}

/** What an emptied field holds in a form: the saved copy has none (the mappers turn "nothing" into undefined). */
const emptied = (held: unknown) => Array.isArray(held) ? [] : typeof held === "string" ? "" : undefined

const unsaved = (caseId: string, part: Part, form: LiveSectionForm) =>
  autosaveManager.hasUnsavedChanges(caseId, part, form.payloadOf(form.getValues()))

/** After a field changed on two devices was settled (10.21.1): the form shows what was kept or put together. */
function takeInSettled(caseId: string, part: Part, form: LiveSectionForm, record: CaseRecord, fields: readonly string[]) {
  const saved = record[part]
  if (!saved || fields.length === 0) return
  const settled = form.toForm(saved, record.clinicalMode ?? "ADULT")
  const current = form.getValues()
  if ("preopMedicationInstructions" in settled) settled.preopMedicationInstructions = withUnfinishedInstructions(settled.preopMedicationInstructions, current.preopMedicationInstructions)
  const merged = { ...current }
  for (const key of fields) {
    if (!(key in settled)) continue
    merged[key] = settled[key] === undefined ? emptied(current[key]) : settled[key]
    form.setValue(key, merged[key], { shouldDirty: false })
  }
  const payload = form.payloadOf(merged)
  autosaveManager.confirmFields(caseId, part, Object.fromEntries(fields.filter(key => key in payload).map(key => [key, payload[key]])))
  form.afterTakeIn?.(merged)
}

export async function pullSectionOnce(caseId: string, part: Part, form: LiveSectionForm): Promise<"done" | "busy"> {
  if (formLooksBusy() || unsaved(caseId, part, form)) return "busy"
  const mark = autosaveManager.changeMark(caseId, part)
  const record = await apiJson<CaseRecord>(`/api/cases/${caseId}`)
  const saved = record[part]
  if (!saved) return "done"
  // Typed, saved or tapped while the case was read: this read may be older than the screen. Read again.
  if (formLooksBusy() || unsaved(caseId, part, form) || autosaveManager.changeMark(caseId, part) !== mark) return "busy"
  const theirs = form.toForm(saved, record.clinicalMode ?? "ADULT")
  const current = form.getValues()
  if ("preopMedicationInstructions" in theirs) theirs.preopMedicationInstructions = withUnfinishedInstructions(theirs.preopMedicationInstructions, current.preopMedicationInstructions)
  // A field the other person emptied comes back from the server as nothing: it empties here too, or this screen
  // would go on showing it, record it as saved, and could write it back.
  const keys = differingFieldKeys(current, theirs, { undefinedClears: true })
  const incoming = (key: string) => theirs[key] === undefined ? emptied(current[key]) : theirs[key]
  const merged = { ...current }
  for (const key of keys) merged[key] = incoming(key)
  autosaveManager.hydrateSection(caseId, part, form.payloadOf(merged), saved.syncRevision ?? saved.updatedAt ?? null)
  for (const key of keys) form.setValue(key, incoming(key), { shouldDirty: false })
  if (keys.length > 0) form.afterTakeIn?.(merged)
  return "done"
}
