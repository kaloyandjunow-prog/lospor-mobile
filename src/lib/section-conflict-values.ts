import { legacyComplications } from "@lospor/core/complication-events"
import { AIRWAY_FIELDS_FROM_LIST, SECTION_FIELDS_TOGETHER, answerSectionEdit, mergeSectionEdit, type CaseSection, type SectionMerge } from "@lospor/core/sync"
import { canonicalizePostopPatch } from "@lospor/core/case-payloads"
import { formatComplications } from "@/lib/intraop-complications"
import { hhmmFromStoredTime } from "@/lib/intraop-projection"
import { valuesFromPostop, type PostopRecord } from "@/lib/postop-server-values"
import { buildPreopPayload } from "@/lib/preop-payload"
import { valuesFromServerPreop, type ServerPreop } from "@/lib/preop-server-values"

type Values = Record<string, unknown>
export type ConflictCaseRecord = Values & { clinicalMode?: "ADULT" | "PEDIATRIC" }

/** A section as the server holds it, in the shape this phone saves it. */
export function savedSectionValues(section: CaseSection, record: ConflictCaseRecord): Values | null {
  const saved = record[section] as Values | null | undefined
  if (!saved) return null
  if (section === "preop") return buildPreopPayload(valuesFromServerPreop(saved as ServerPreop, record.clinicalMode) as Values) as Values
  if (section === "postop") return canonicalizePostopPatch(valuesFromPostop(saved as PostopRecord) as unknown as Values) as Values
  return saved
}

const DERIVED: Record<CaseSection, ReadonlySet<string>> = {
  preop: new Set(["bmi", "rcriScore", "gutaScore", "apfelScore", "stopBangScore", "povocScore", "coldsScore", "ageYears"]),
  postop: new Set(["aldreteTotal", "stewardTotal", "flaccTotal", "nipsTotal", "paedScore"]),
  intraop: new Set(["monthYear", "timezone", "endCorrectionReason"]),
}
const TIMING = ["startTime", "startedAt", "endTime", "endedAt", "endTimeNextDay"]
const SIZES = new Set(["lmaSize", "oralTubeSize", "nasalTubeSize", "dltSize", "endobronchialSize"])

/** The intraop record keeps some fields in another shape than this phone sends them. */
function intraopComparable(field: string, value: unknown): unknown {
  if (value === false || value == null) return null
  if (field === "startTime" || field === "endTime") return hhmmFromStoredTime(value)
  if (field === "startedAt" || field === "endedAt") return Date.parse(String(value)) || null
  return SIZES.has(field) ? String(value) : value
}

/** The old line of complications: its items are a list and its notes a text of their own. */
function mergeComplications(mine: unknown, base: unknown, theirs: unknown): string | null | undefined {
  const parts = (value: unknown) => ({ ...legacyComplications(typeof value === "string" ? value : null) }) as Values
  const [here, before, there] = [parts(mine), parts(base), parts(theirs)]
  const { send, asked } = mergeSectionEdit({ mine: here, base: before, theirs: there })
  if (asked.length > 0) return undefined
  const both = { ...there, ...send } as { selected: string[]; notes: string }
  return formatComplications(both.selected, both.notes)
}

const derivedFields = (section: CaseSection, mine: Values): ReadonlySet<string> =>
  new Set([...DERIVED[section], ...("airwayDeviceEntries" in mine ? AIRWAY_FIELDS_FROM_LIST : [])])

/** What is still to be saved of `mine`, and which fields the person must choose for: one per thing changed on both sides. */
export function mergeForSection(section: CaseSection, { mine, base, theirs }: { mine: Values; base: Values; theirs: Values }): SectionMerge {
  return mergeSectionEdit({
    mine, base, theirs, derived: derivedFields(section, mine), together: SECTION_FIELDS_TOGETHER[section],
    ...(section === "intraop" ? {
      comparable: intraopComparable,
      merge: (field: string, here: unknown, before: unknown, there: unknown) => field === "complications" ? mergeComplications(here, before, there) : undefined,
    } : {}),
  })
}

/** Puts one answer in place, with the fields that go with it. */
export function applyAnswer(section: CaseSection, send: Values, { mine, base }: { mine: Values; base: Values }, field: string, answer: "keep" | "replace"): void {
  answerSectionEdit(send, { mine, base, field, keepTheirs: answer === "keep", derived: derivedFields(section, mine), together: SECTION_FIELDS_TOGETHER[section] })
}

/** The server works out the end and the length of the case from the whole of its timing, so none of it is sent alone. */
export function withWholeTiming(section: CaseSection, send: Values, mine: Values, theirs: Values): Values {
  if (section !== "intraop" || !TIMING.some(field => field in send)) return send
  const whole: Values = { ...send }
  for (const field of ["startTime", "endTime"]) {
    const value = field in whole ? whole[field] : theirs[field]
    if (value != null) whole[field] = hhmmFromStoredTime(value)
  }
  for (const field of ["startedAt", "endedAt"]) if (!(field in whole) && theirs[field] != null) whole[field] = theirs[field]
  if (!("timezone" in whole)) whole.timezone = theirs.timezone ?? mine.timezone
  return whole
}
