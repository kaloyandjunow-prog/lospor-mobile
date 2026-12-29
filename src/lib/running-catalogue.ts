import { useCallback } from "react"
import { displayedCatalogName } from "@lospor/core/display"
import { intraopMenuItemOf } from "@lospor/core/intraop-menu"
import type { LogEvent } from "@/lib/intraop-log-event"
import { usePreferences } from "@/lib/preferences-context"

/** Where each running item's name is looked up: the table's rows and every question about one say it the same way. */
export const RUNNING_CATEGORY = { agent: "INHALATIONAL_AGENT", infusion: "INTRAOP_INFUSION", fluid: "INTRAOP_FLUID" } as const

/** A started item named as its row in the table is, by the reader's names setting. */
export function useRunningName(): (start: LogEvent) => string {
  const { language, bulgarianNames } = usePreferences()
  return useCallback((start: LogEvent) => {
    const kind = intraopMenuItemOf(start)?.kind
    const name = start.name ?? start.label ?? ""
    return kind === "agent" || kind === "infusion" || kind === "fluid" ? displayedCatalogName(RUNNING_CATEGORY[kind], name, language, bulgarianNames) : name
  }, [bulgarianNames, language])
}
