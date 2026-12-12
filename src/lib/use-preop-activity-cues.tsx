import React, { useState } from "react"
import { Pressable, Text, View } from "react-native"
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
export function usePreopActivityCues({ caseId, loadedCase, section, form }: {
  /** The case the cues are for: a reopened one, or one this screen created. */
  caseId: string | null | undefined
  /** The reopened case whose saved copy must be in the form before typing (not one created here). Defaults to caseId. */
  loadedCase?: string | null
  /** The section being edited; null on the overview. */
  section: string | null
  form: { getValues: () => unknown; setValue: (name: never, value: never, options?: { shouldDirty?: boolean }) => void }
}) {
  const [loadedCaseId, setLoadedCaseId] = useState<string | null>(null)
  const [failedCaseId, setFailedCaseId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const lockFor = loadedCase === undefined ? caseId : loadedCase
  const formLocked = !!lockFor && loadedCaseId !== lockFor
  useReportCaseSection(caseId ?? null, caseActivitySection("preop", section))
  useLiveSectionPull(caseId, "preop", {
    getValues: () => form.getValues() as Values,
    setValue: form.setValue as unknown as (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void,
    payloadOf: values => buildPreopPayload(values as Parameters<typeof buildPreopPayload>[0]) as Values,
    toForm: (saved, mode) => valuesFromServerPreop(saved as ServerPreop, mode) as unknown as Values,
  }, !formLocked)
  const loadFailed = !!lockFor && failedCaseId === lockFor && loadedCaseId !== lockFor
  const retry = () => { setFailedCaseId(null); setReloadKey(key => key + 1) }
  const onCaseLoaded = (id: string) => { setFailedCaseId(null); setLoadedCaseId(id) }
  return { formLocked, loadFailed, retry, reloadKey, onCaseLoaded, onCaseLoadFailed: setFailedCaseId }
}

/** Above a reopened case's form: who else is in it, and "Зарежда случая…" until it has loaded. */
export function PreopCaseNotices({ caseId, locked, loadingLabel, failed, failedLabel, retryLabel, onRetry }: {
  caseId: string | null | undefined
  locked: boolean
  loadingLabel: string
  /** The case could not be read: say so, with a way to try again, instead of waiting for ever. */
  failed?: boolean
  failedLabel?: string
  retryLabel?: string
  onRetry?: () => void
}) {
  if (!caseId) return null
  return (
    <View style={{ marginHorizontal: 4 }}>
      <CasePresenceBanner caseId={caseId} />
      {locked && failed ? (
        <View style={{ alignItems: "center", gap: 10, marginTop: 16 }}>
          <Text testID="preop-load-failed" style={{ color: colors.danger, fontSize: 14, fontWeight: "700", textAlign: "center" }}>{failedLabel}</Text>
          <Pressable testID="preop-load-retry" accessibilityRole="button" onPress={onRetry} style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1, borderColor: colors.primary, justifyContent: "center" }}>
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "800" }}>{retryLabel}</Text>
          </Pressable>
        </View>
      ) : locked ? (
        <Text style={{ color: colors.textMuted, fontSize: 14, fontWeight: "700", textAlign: "center", marginTop: 16 }}>
          {loadingLabel}
        </Text>
      ) : null}
    </View>
  )
}
