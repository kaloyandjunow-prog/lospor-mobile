import type { IntraopTimelineIssue, IntraopTimelineIssueCode } from "@lospor/core/intraop-commands"

import type { ClinicalStringKey } from "@/i18n/clinical-strings"

const MESSAGE_KEYS: Record<IntraopTimelineIssueCode, ClinicalStringKey> = {
  STOP_BEFORE_START: "timelineStopBeforeStart",
  NOT_RUNNING: "timelineNotRunning",
  STOP_BEFORE_LATER_CHANGE: "timelineStopBeforeChange",
  ALREADY_RUNNING: "timelineAlreadyRunning",
  FUTURE_VITAL: "timelineFutureVital",
  BEFORE_CASE_START: "timelineBeforeCaseStart",
  AFTER_CASE_END: "timelineAfterCaseEnd",
}

/** The message for the first refused rule, as a clinical string key. */
export function timelineRefusalMessageKey(issues: IntraopTimelineIssue[]): ClinicalStringKey | null {
  return issues.length ? MESSAGE_KEYS[issues[0].code] : null
}

/** The message for a rule the server refused by its code (10.9.0), or null for a code that is not a timeline rule. */
export function timelineCodeMessageKey(code: string | null | undefined): ClinicalStringKey | null {
  return code && Object.prototype.hasOwnProperty.call(MESSAGE_KEYS, code) ? MESSAGE_KEYS[code as IntraopTimelineIssueCode] : null
}
