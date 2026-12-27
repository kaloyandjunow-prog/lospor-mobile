import { caseMatchesQuery } from "@lospor/core/bulgarian-search"

/** The dashboard's search: what the card shows, and the everyday names of the operation and the diagnosis. */
export function dashboardCaseMatches(query: string, label: string, item: {
  caseCode: string
  preop?: { diagnosis?: string; plannedProcedure?: string; procedureGroups?: string[]; diagnosisCodes?: string[] }
  user?: { name?: string }
}): boolean {
  const { preop } = item
  return caseMatchesQuery(query, {
    texts: [label, preop?.diagnosis, preop?.plannedProcedure, item.caseCode, item.user?.name],
    procedureGroups: preop?.procedureGroups, diagnosisCodes: preop?.diagnosisCodes,
  })
}
