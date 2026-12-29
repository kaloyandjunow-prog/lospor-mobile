import { conflictValueText } from "@lospor/core/conflict-value"
import { editConflictText } from "@lospor/core/edit-conflict"
import type { CasePatchOutcome, ConflictInfo } from "@lospor/core/sync"
import { conflictFieldLabel } from "@/i18n/conflict-fields"
import { apiJson } from "@/lib/api"
import { autosaveManager } from "@/lib/autosave-manager"
import { askConflict, sectionSettled } from "@/lib/section-conflict-store"
import { applyAnswer, mergeForSection, savedSectionValues, withWholeTiming, type ConflictCaseRecord } from "@/lib/section-conflict-values"

type Values = Record<string, unknown>
type Language = "bg" | "en"

const VALUE_NAMES: Record<string, Record<string, readonly [bg: string, en: string]>> = {
  sex: { MALE: ["мъж", "male"], FEMALE: ["жена", "female"], UNKNOWN: ["не е посочен", "not stated"] },
  disposition: { WARD: ["отделение", "ward"], PACU: ["PACU", "PACU"], ICU: ["ICU", "ICU"], DECEASED: ["починал", "deceased"] },
  clinicalMode: { ADULT: ["възрастен", "adult"], PEDIATRIC: ["дете", "child"] },
}
/** A long note is recognised by its beginning; the two buttons must stay readable. */
const SHOWN = 80
const cut = (text: string) => text.length > SHOWN ? `${text.slice(0, SHOWN - 1).trimEnd()}…` : text

function valueText(field: string, values: Values, language: Language): string {
  const bg = language === "bg"
  const value = values[field]
  if (value == null || value === "" || (Array.isArray(value) && value.length === 0)) return bg ? "без стойност" : "no value"
  const named = typeof value === "string" ? VALUE_NAMES[field]?.[value] : undefined
  if (named) return named[bg ? 0 : 1]
  if (field === "startTime" || field === "endTime") return String(value).replace(/^.*T(\d\d:\d\d).*$/, "$1")
  if (field === "ageValue") {
    const unit = ({ DAYS: ["дни", "days"], MONTHS: ["месеца", "months"], YEARS: ["г.", "years"] } as Record<string, string[]>)[String(values.ageUnit)]
    return unit ? `${value} ${unit[bg ? 0 : 1]}` : String(value)
  }
  return cut(conflictValueText(value, {
    yes: bg ? "да" : "yes", no: bg ? "не" : "no", bg,
    field: key => conflictFieldLabel(key, language),
    time: iso => new Date(iso).toLocaleString(bg ? "bg-BG" : "en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
  }))
}

/** "кръвозагуба (mL)" inside a sentence; an abbreviation keeps its capitals. */
const inSentence = (label: string) => /^\p{Lu}\p{Ll}/u.test(label) ? label[0].toLowerCase() + label.slice(1) : label

/** "Кръвозагуба (mL)" and 300 are said "кръвозагуба 300 mL". */
function item(field: string, theirs: Values, mine: Values, language: Language) {
  const label = conflictFieldLabel(field, language)
  const [, name, unit] = /^(.+) \(([^()]+)\)$/.exec(label) ?? []
  const measured = !!unit && [theirs[field], mine[field]].every(value => value == null || value === "" || Number.isFinite(Number(value)))
  const said = (values: Values) => {
    const text = valueText(field, values, language)
    return measured && values[field] != null && values[field] !== "" ? `${text} ${unit}` : text
  }
  return { name: inSentence(measured ? name : label), theirs: said(theirs), mine: said(mine) }
}

/** Changed again while it was being settled: looked at once more, but not for ever. */
const MOST_ROUNDS = 5

/**
 * A form was saved here after it had changed on another device (10.21.1). What each side changed is kept; only for a field
 * both changed to different values is the person asked which stays. Null when it could not be settled now: the edit stays
 * queued, and the next send comes back here.
 */
export async function settleSectionConflict(conflict: ConflictInfo, language: Language): Promise<CasePatchOutcome | null> {
  let info = conflict
  for (let round = 0; round < MOST_ROUNDS; round++) {
    const { caseId, section, localPayload: mine, base = {} } = info
    /** What this screen shows in the fields it looks at, those that go with its change included. */
    const shown = { ...base, ...mine }
    const record = await apiJson<ConflictCaseRecord>(`/api/cases/${caseId}`)
    const saved = record[section] as (Values & { syncRevision?: number; updatedAt?: string }) | null | undefined
    const theirs = savedSectionValues(section, record)
    if (!saved || !theirs) return null
    const { send, asked } = mergeForSection(section, { mine, base, theirs })
    for (const { field } of asked) {
      const { message, keep, replace } = editConflictText({
        who: null, language,
        items: [item(field, theirs, shown, language)],
      })
      const answer = await askConflict({ message, keep, replace })
      if (answer === null) return null
      applyAnswer(section, send, { mine, base }, field, answer)
    }
    const resolved = withWholeTiming(section, send, mine, theirs)
    const server = Object.fromEntries(Object.keys(shown).map(field => [field, theirs[field] ?? null]))
    const outcome = await autosaveManager.settleConflict(info, { resolved, server, revision: saved.syncRevision ?? saved.updatedAt ?? null })
    if (outcome.result === "conflict" && outcome.conflict) {
      info = { caseId, section, ...outcome.conflict }
      continue
    }
    const fields = Object.keys(shown).filter(field => JSON.stringify(field in resolved ? resolved[field] : theirs[field] ?? null) !== JSON.stringify(shown[field] ?? null))
    sectionSettled({ caseId, section, record: { ...record, [section]: { ...saved, ...resolved } }, fields })
    return outcome
  }
  return null
}
