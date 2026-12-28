import { plannedProcedureLabel } from "@lospor/core/procedure-codes"
import { recordAge, type RecordPreop } from "@lospor/core/record-facts"
import type { ClinicalStringKey } from "@/lib/preferences-context"

/**
 * "Oct 2026" / "окт 2026 г.": the case month as the web case page writes it.
 * The full date of a started case is in the intraop card.
 */
export function formatCaseMonth(monthYear: string, language: string): string {
  const [year, month] = monthYear.split("-").map(Number)
  if (!year || !month) return monthYear
  return new Intl.DateTimeFormat(language === "bg" ? "bg-BG" : "en-GB", { month: "short", year: "numeric" }).format(new Date(year, month - 1, 1))
}

type ProcedurePreop = NonNullable<Parameters<typeof plannedProcedureLabel>[0]> & { plannedProcedure?: string | null; proceduresJson?: { label?: string | null }[] | null }

/** The case header's title: what is planned, every procedure of it. Null when nothing is entered. */
export function caseProcedureTitle(preop: ProcedurePreop | null | undefined, language: string): string | null {
  return (preop?.procedureUndetermined ? plannedProcedureLabel(preop, language) : null)
    || preop?.plannedProcedure || preop?.proceduresJson?.[0]?.label || null
}

/** The case header's short line: age, sex, ASA, month. */
export function caseMetaParts(
  caseData: { preop?: (RecordPreop & { asaScore?: string | null }) | null; intraop?: { monthYear?: string | null } | null } | null | undefined,
  tc: (key: ClinicalStringKey) => string,
  language: string,
): string[] {
  const parts: string[] = []
  const preop = caseData?.preop
  const age = recordAge(preop, language)
  if (age) parts.push(age)
  if (preop?.sex) parts.push(preop.sex === "MALE" ? tc("sexMaleShort") : preop.sex === "FEMALE" ? tc("sexFemaleShort") : preop.sex)
  if (preop?.asaScore) parts.push(`ASA ${preop.asaScore}`)
  if (caseData?.intraop?.monthYear) parts.push(formatCaseMonth(caseData.intraop.monthYear, language))
  return parts
}
