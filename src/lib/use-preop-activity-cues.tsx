import React, { useState } from "react"
import { Text, View } from "react-native"
import { caseActivitySection } from "@lospor/core/case-activity"
import { CasePresenceBanner } from "@/components/CasePresenceBanner"
import { useReportCaseSection } from "@/lib/case-activity-store"
import { buildPreopPayload } from "@/lib/preop-payload"
import { valuesFromServerPreop, type ServerPreop } from "@/lib/preop-server-values"
import { useLiveSectionPull } from "@/lib/use-live-section-pull"
import { colors } from "@/theme/colors"

type Values = Record<string, unknown>

/**
 * A reopened preop case on the tablet, beyond the form itself:
 *
 * - It takes no typing until its saved copy is in the form. The load replaces every field, so words typed before
 *   it landed were wiped (and, unsaved, lost).
 * - Editing cues (10.15.0): the others see which section this screen is on, and a colleague's saved change comes
 *   into the open form (see use-live-section-pull).
 */
export function usePreopActivityCues({ caseId, section, form }: {
  caseId: string | null | undefined
  /** The section being edited; null on the overview. */
  section: string | null
  form: { getValues: () => unknown; setValue: (name: never, value: never, options?: { shouldDirty?: boolean }) => void }
}) {
  const [loadedCaseId, setLoadedCaseId] = useState<string | null>(null)
  const formLocked = !!caseId && loadedCaseId !== caseId
  useReportCaseSection(caseId ?? null, caseActivitySection("preop", section))
  useLiveSectionPull(caseId, "preop", {
    getValues: () => form.getValues() as Values,
    setValue: form.setValue as unknown as (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void,
    payloadOf: values => buildPreopPayload(values as Parameters<typeof buildPreopPayload>[0]) as Values,
    toForm: (saved, mode) => valuesFromServerPreop(saved as ServerPreop, mode) as unknown as Values,
  }, !formLocked)
  return { formLocked, onCaseLoaded: setLoadedCaseId }
}

/** Above a reopened case's form: who else is in it, and "Зарежда случая…" until it has loaded. */
export function PreopCaseNotices({ caseId, locked, loadingLabel }: { caseId: string | null | undefined; locked: boolean; loadingLabel: string }) {
  if (!caseId) return null
  return (
    <View style={{ marginHorizontal: 4 }}>
      <CasePresenceBanner caseId={caseId} />
      {locked ? (
        <Text style={{ color: colors.textMuted, fontSize: 14, fontWeight: "700", textAlign: "center", marginTop: 16 }}>
          {loadingLabel}
        </Text>
      ) : null}
    </View>
  )
}
