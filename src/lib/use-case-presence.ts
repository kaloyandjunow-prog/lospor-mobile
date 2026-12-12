import type { CasePresence } from "@lospor/core/case-presence"
import { useCaseActivityStore } from "@/lib/case-activity-store"

/**
 * Who has this case open (10.8.0): the screen reports itself while the case is open and is told who else is
 * in it. A notice only -- several people work in one case and the last edit wins. Shares one heartbeat per
 * case with every other reader (see case-activity-store).
 */
export function useCasePresence(caseId: string | null, enabled = true): CasePresence | null {
  return useCaseActivityStore(caseId, enabled).presence
}
