import { conflictFieldName, editConflicts, editConflictText, rebaseEdit } from "@lospor/core/edit-conflict"
import { actionSheet } from "@/lib/notify"
import { localTimeOf } from "@lospor/core/intraop-time"

/** Who last changed an entry, by its id; set by the open case screen while the hospital has editing cues on. */
let nameOfChanger: ((eventId: string) => string | null) | null = null
export function setEntryChanger(read: ((eventId: string) => string | null) | null): void { nameOfChanger = read }

/**
 * What an edit made in an open sheet saves. Only what it changed is written, over the entry as it is now; where another
 * person changed the same field meanwhile to another value, the one saving is asked which stays. No answer keeps theirs.
 */
export function resolveEdit<T extends object>({ id, opened, stored, edited, fields, language, timeZone, show }: {
  id: string
  /** The entry as the sheet took it. */
  opened: T | undefined
  stored: T | undefined
  edited: T
  fields: readonly string[]
  language: string
  timeZone?: string | null
  /** A stored number in the units on screen. */
  show?: (field: string, value: unknown) => string | null
}): Promise<T> {
  const mine = rebaseEdit(opened, stored, edited, fields)
  const conflicts = editConflicts(opened, stored, mine, fields)
  if (conflicts.length === 0) return Promise.resolve(mine)
  const lang = language === "bg" ? "bg" as const : "en" as const
  const text = (field: string, value: unknown): string => {
    if (value == null || value === "") return lang === "bg" ? "без стойност" : "no value"
    if (field === "ts") return localTimeOf(new Date(String(value)), timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone) ?? String(value)
    return show?.(field, value) ?? String(value)
  }
  const ask = editConflictText({
    who: nameOfChanger?.(id) ?? null, language: lang,
    items: conflicts.map(({ field, theirs, mine: own }) => ({ name: conflictFieldName(field, lang), theirs: text(field, theirs), mine: text(field, own) })),
  })
  const theirs = { ...mine, ...Object.fromEntries(conflicts.map(({ field, theirs: value }) => [field, value])) }
  return new Promise(resolve => actionSheet(ask.message, undefined, [
    { label: ask.replace, onPress: () => resolve(mine) },
    { label: ask.keep, cancel: true, onPress: () => resolve(theirs) },
  ]))
}
