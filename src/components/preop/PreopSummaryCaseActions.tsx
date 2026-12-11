import { useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import type { CancellationReason } from "@lospor/core/case-cancellation"
import { AppModal as Modal } from "@/components/AppModal"
import { CancelProcedureStep } from "@/components/dashboard/CancelProcedureStep"
import { CaseNursesStep, PlannedDateStep } from "@/components/dashboard/DashboardCasePlanning"
import { apiJson, ApiError } from "@/lib/api"
import { dashboardMenuActions } from "@/lib/case-actions"
import { notify } from "@/lib/notify"
import type { ClinicalStringKey, TranslationKey } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

export type SummaryCase = {
  id: string
  status?: string | null
  plannedSurgeryDate?: string | null
  intraop?: { startedAt?: unknown; startTime?: unknown } | null
  capabilities?: { canWrite?: boolean; isNurse?: boolean; canAssignNurses?: boolean } | null
  nurses?: unknown[]
}

type Step = "plannedDate" | "nurses" | "cancel" | null

/**
 * The dashboard's case menu on the preop summary (2026-12-11): the planned
 * operation date, the anaesthesia nurses, and cancelling the procedure (or
 * undoing it), by the same rules as on the dashboard (Core roles, case-actions).
 */
export function PreopSummaryCaseActions({ summaryCase, language, t, tc, onChanged }: {
  summaryCase: SummaryCase
  language: "en" | "bg"
  t: (key: TranslationKey) => string
  tc: (key: ClinicalStringKey) => string
  onChanged: () => void
}) {
  const [step, setStep] = useState<Step>(null)
  const [reason, setReason] = useState<CancellationReason | null>(null)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const actions = dashboardMenuActions({
    status: summaryCase.status,
    intraop: summaryCase.intraop,
    writable: summaryCase.capabilities?.canWrite === true,
    nurse: summaryCase.capabilities?.isNurse === true,
    canAssignNurses: summaryCase.capabilities?.canAssignNurses,
    nursesOnCase: summaryCase.nurses?.length,
  })
  const done = () => { setStep(null); onChanged() }

  const cancelProcedure = async () => {
    if (!reason || (reason === "OTHER" && !note.trim())) return
    setBusy(true)
    try {
      await apiJson(`/api/cases/${summaryCase.id}/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, ...(note.trim() ? { note: note.trim() } : {}) }) })
      done()
    } catch (err) {
      notify(t("error"), err instanceof ApiError && err.sourceMessage === "CANCELLATION_TOO_LATE" ? t("cancellationTooLate") : err instanceof Error && err.message ? err.message : t("cancellationFailed"))
    } finally { setBusy(false) }
  }
  const undoCancellation = async () => {
    setBusy(true)
    try {
      await apiJson(`/api/cases/${summaryCase.id}/cancel`, { method: "DELETE" })
      onChanged()
    } catch (err) {
      notify(t("error"), err instanceof Error && err.message ? err.message : t("actionFailed"))
    } finally { setBusy(false) }
  }

  const chip = { paddingHorizontal: 14, paddingVertical: 11, minHeight: 44, justifyContent: "center" as const, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }
  const chipText = { color: colors.textPrimary, fontSize: 14, fontWeight: "700" as const }
  const date = summaryCase.plannedSurgeryDate?.slice(0, 10) ?? null
  if (!actions.plannedDate && !actions.assignNurses && !actions.cancel && !actions.undoCancel) return null

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }} testID="preop-summary-case-actions">
      {actions.plannedDate ? (
        <TouchableOpacity testID="preop-summary-planned-date" style={chip} onPress={() => setStep("plannedDate")}>
          <Text style={chipText}>{tc("dmPlannedDate")}{date ? ` · ${date.split("-").reverse().join(".")}` : ""}</Text>
        </TouchableOpacity>
      ) : null}
      {actions.assignNurses ? (
        <TouchableOpacity testID="preop-summary-nurses" style={chip} onPress={() => setStep("nurses")}>
          <Text style={chipText}>{tc("dmCaseNurses")}</Text>
        </TouchableOpacity>
      ) : null}
      {actions.cancel === "available" ? (
        <TouchableOpacity testID="preop-summary-cancel" style={chip} onPress={() => { setReason(null); setNote(""); setStep("cancel") }}>
          <Text style={{ ...chipText, color: colors.warning }}>{t("cancelProcedureTitle")}…</Text>
        </TouchableOpacity>
      ) : null}
      {actions.undoCancel ? (
        <TouchableOpacity testID="preop-summary-undo-cancel" style={chip} disabled={busy} onPress={() => { void undoCancellation() }}>
          <Text style={chipText}>{t("undoCancellation")}</Text>
        </TouchableOpacity>
      ) : null}
      <Modal visible={step !== null} transparent animationType="fade" onRequestClose={() => setStep(null)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }} onPress={() => setStep(null)} activeOpacity={1}>
          <View style={{ backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 }} onStartShouldSetResponder={() => true}>
            {step === "plannedDate" ? <PlannedDateStep caseId={summaryCase.id} value={date} tc={tc} onDone={done} onBack={() => setStep(null)} /> : null}
            {step === "nurses" ? <CaseNursesStep caseId={summaryCase.id} tc={tc} onDone={done} onBack={() => setStep(null)} /> : null}
            {step === "cancel" ? <CancelProcedureStep reason={reason} setReason={setReason} note={note} setNote={setNote} busy={busy} language={language} t={t} onConfirm={() => { void cancelProcedure() }} onBack={() => setStep(null)} /> : null}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  )
}
