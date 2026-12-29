import type { CasePatchOutcome, CaseSection, ConflictInfo } from "@lospor/core/sync"

/**
 * A form's field changed on this phone and on another device (10.21.1). The autosave manager hands the conflict here, the
 * root of the app settles it (section-conflict.ts), and an open screen is told what was settled.
 */
type Handler = (info: ConflictInfo) => Promise<CasePatchOutcome | null>
let handler: Handler | null = null
const running = new Map<string, Promise<CasePatchOutcome | null>>()

export function setConflictHandler(next: Handler | null): void { handler = next }

/** One at a time for a section: a save made while its question is open waits for the same answer. */
export function handleConflict(info: ConflictInfo): Promise<CasePatchOutcome | null> {
  const key = `${info.caseId}:${info.section}`
  const before = running.get(key)
  if (before) return before
  if (!handler) return Promise.resolve(null)
  // Not settled (no connection, signed out): the edit stays queued and the next send reports it again.
  const settling = handler(info).catch(() => null).finally(() => { running.delete(key) })
  running.set(key, settling)
  return settling
}

export type ConflictQuestion = { message: string; keep: string; replace: string }
export type ConflictAnswer = "keep" | "replace"
type Waiting = ConflictQuestion & { answer: (answer: ConflictAnswer | null) => void }
let waiting: Waiting[] = []
const questionListeners = new Set<() => void>()
const changed = () => { for (const listener of questionListeners) listener() }

export function askConflict(question: ConflictQuestion): Promise<ConflictAnswer | null> {
  return new Promise(resolve => {
    waiting = [...waiting, { ...question, answer: resolve }]
    changed()
  })
}
export const currentConflictQuestion = (): ConflictQuestion | null => waiting[0] ?? null
export function subscribeConflictQuestion(listener: () => void): () => void {
  questionListeners.add(listener)
  return () => { questionListeners.delete(listener) }
}
export function answerConflict(answer: ConflictAnswer): void {
  const [first, ...rest] = waiting
  waiting = rest
  changed()
  first?.answer(answer)
}
/** Signed out with a question open: nobody answered it. */
export function dropConflictQuestions(): void {
  const open = waiting
  waiting = []
  changed()
  for (const question of open) question.answer(null)
}

/** What was settled: the server's copy with the values chosen and merged in it, and the fields the screen must show anew. */
export type SettledSection = { caseId: string; section: CaseSection; record: Record<string, unknown>; fields: string[] }
const settledListeners = new Set<(settled: SettledSection) => void>()
export function onSectionSettled(listener: (settled: SettledSection) => void): () => void {
  settledListeners.add(listener)
  return () => { settledListeners.delete(listener) }
}
export function sectionSettled(settled: SettledSection): void {
  for (const listener of settledListeners) {
    try { listener(settled) } catch { /* a screen cannot break the saving */ }
  }
}
