import type { LogEvent } from "@/lib/intraop-log-event"

/**
 * The log as it was when the entry sheet now open was opened; null while none is. A rate changed in a cell that another
 * person changed meanwhile is told apart by it from a rate the reader saw and corrects.
 */
export const entryBaseline: { log: readonly LogEvent[] | null } = { log: null }
