import { Text } from "react-native"
import { ClosedCaseNotice } from "@/components/ClosedCaseNotice"
import { usePreferences } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

export type AutosaveState = "idle" | "saving" | "saved" | "queued" | "blocked" | "error"

/** Under the postop summary: how the last save went, or that the case is closed and nothing is saved. */
export function PostopSaveStatus({ closed, state, message, savedAt }: {
  closed: boolean
  state: AutosaveState
  /** What the save said when it was refused or failed. */
  message: string | null
  savedAt: string | null
}) {
  const { t, tc } = usePreferences()
  if (closed) return <ClosedCaseNotice />
  const color = state === "error" || state === "blocked" ? colors.danger : state === "queued" ? colors.warning : colors.textMuted
  return (
    <Text style={{ color, fontSize: 12, fontWeight: "800", marginTop: 2, marginBottom: 4, textAlign: "right" }}>
      {state === "saving"
        ? tc("autosaveSaving")
        : state === "queued"
        ? tc("autosaveQueued")
        : state === "blocked"
        ? (message ?? tc("draftBlocked"))
        : state === "error"
        ? (message ?? tc("autosaveError"))
        : savedAt
        ? `${t("savedAt")} ${savedAt}`
        : tc("autosaveReady")}
    </Text>
  )
}
