import { useState } from "react"
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native"
import type { CancellationReason } from "@lospor/core/case-cancellation"
import { AppModal as Modal } from "@/components/AppModal"
import { CancelProcedureStep } from "@/components/dashboard/CancelProcedureStep"
import { CaseNursesStep, CaseTeamStep, PlannedDateStep } from "@/components/dashboard/DashboardCasePlanning"
import { TheatreStep } from "@/components/dashboard/TheatreStep"
import { apiJson, ApiError } from "@/lib/api"
import { useBackLayer } from "@/lib/back-layers"
import { dashboardMenuActions } from "@/lib/case-actions"
import { takeOverCase } from "@/lib/dashboard-menu-actions"
import { notify } from "@/lib/notify"
import { assignCaseTheatre, TheatreChangedError, useOperatingTheatres } from "@/lib/use-operating-theatres"
import type { ClinicalStringKey, TranslationKey } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

export type SummaryCase = {
  id: string
  status?: string | null
  plannedSurgeryDate?: string | null
  intraop?: { startedAt?: unknown; startTime?: unknown } | null
  capabilities?: { canWrite?: boolean; isNurse?: boolean; canAssignNurses?: boolean; canTakeOver?: boolean } | null
  nurses?: unknown[]
  theatre?: { id: string | null; name: string | null; changeable?: boolean } | null
}

type Step = "menu" | "plannedDate" | "nurses" | "team" | "theatre" | "cancel" | null

/**
 * Every action of the preop summary in one menu (2026-12-11), as on web:
 * editing the preop, printing, handing over, the operating theatre, the
 * planned date, the nurses, the team, and cancelling the procedure (or undoing
 * it), by the dashboard's rules (Core roles, case-actions). "Start intraop"
 * stays outside it, on the screen.
 */
export function PreopSummaryCaseActions({ summaryCase, canWrite, language, t, tc, printLabel, printing, onPrint, onEdit, onHandover, onChanged }: {
  summaryCase: SummaryCase | null
  /** The case is the reader's to write: edit and hand over. */
  canWrite: boolean
  language: "en" | "bg"
  t: (key: TranslationKey) => string
  tc: (key: ClinicalStringKey) => string
  /** Null while the summary has not loaded: nothing to print yet. */
  printLabel: string | null
  printing: boolean
  onPrint: () => void
  onEdit: () => void
  onHandover: () => void
  onChanged: () => void
}) {
  const [step, setStep] = useState<Step>(null)
  const [reason, setReason] = useState<CancellationReason | null>(null)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const { config: theatreConfig } = useOperatingTheatres()
  // Back from a step returns to the menu; the next Back closes it (10.13.0).
  useBackLayer(step !== null && step !== "menu", () => setStep("menu"))
  useBackLayer(step === "menu", () => setStep(null))
  const actions = dashboardMenuActions({
    status: summaryCase?.status,
    intraop: summaryCase?.intraop,
    writable: summaryCase?.capabilities?.canWrite === true,
    nurse: summaryCase?.capabilities?.isNurse === true,
    canAssignNurses: summaryCase?.capabilities?.canAssignNurses,
    canTakeOver: summaryCase?.capabilities?.canTakeOver,
    nursesOnCase: summaryCase?.nurses?.length,
    theatreChangeable: theatreConfig.enabled && summaryCase?.theatre?.changeable === true,
  })
  const done = () => { setStep(null); onChanged() }
  const run = (action: () => void) => () => { setStep(null); action() }

  const cancelProcedure = async () => {
    if (!summaryCase || !reason || (reason === "OTHER" && !note.trim())) return
    setBusy(true)
    try {
      await apiJson(`/api/cases/${summaryCase.id}/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, ...(note.trim() ? { note: note.trim() } : {}) }) })
      done()
    } catch (err) {
      notify(t("error"), err instanceof ApiError && err.sourceMessage === "CANCELLATION_TOO_LATE" ? t("cancellationTooLate") : err instanceof Error && err.message ? err.message : t("cancellationFailed"))
    } finally { setBusy(false) }
  }
  const takeOver = async () => {
    if (!summaryCase) return
    setBusy(true)
    try { if (await takeOverCase(summaryCase.id, t)) done() } finally { setBusy(false) }
  }
  const undoCancellation = async () => {
    if (!summaryCase) return
    setBusy(true)
    try {
      await apiJson(`/api/cases/${summaryCase.id}/cancel`, { method: "DELETE" })
      done()
    } catch (err) {
      notify(t("error"), err instanceof Error && err.message ? err.message : t("actionFailed"))
    } finally { setBusy(false) }
  }
  const chooseTheatre = async (theatreId: string | null) => {
    if (!summaryCase) return
    setBusy(true)
    try {
      await assignCaseTheatre(summaryCase.id, theatreId, summaryCase.theatre?.id ?? null)
      done()
    } catch (err) {
      if (err instanceof TheatreChangedError) {
        const name = err.current?.name ?? t("noTheatre")
        notify(t("theatreLabel"), (err.changedBy ? t("theatreChangedMeanwhileBy").replace("{name}", err.changedBy) : t("theatreChangedMeanwhile")).replace("{theatre}", name))
        done()
        return
      }
      notify(t("error"), err instanceof Error && err.message ? err.message : t("theatreChangeFailed"))
    } finally { setBusy(false) }
  }

  const date = summaryCase?.plannedSurgeryDate?.slice(0, 10) ?? null
  const row = { paddingVertical: 16, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row" as const, justifyContent: "space-between" as const }
  const rowText = { color: colors.textPrimary, fontSize: 16, fontWeight: "700" as const }
  const more = <Text style={{ color: colors.textMuted, fontSize: 18 }}>›</Text>

  return (
    <View testID="preop-summary-case-actions">
      <TouchableOpacity testID="preop-summary-actions" accessibilityRole="button" onPress={() => setStep("menu")}
        style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
        <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "800" }}>{tc("preopSummaryActions")}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>▾</Text>
      </TouchableOpacity>
      <Modal visible={step !== null} transparent animationType="fade" onRequestClose={() => setStep(null)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }} onPress={() => setStep(null)} activeOpacity={1}>
          <View style={{ backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 }} onStartShouldSetResponder={() => true}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 16 }} />
            {step === "menu" ? <>
              <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "800", marginBottom: 12 }}>{tc("preopSummaryActions")}</Text>
              {canWrite ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-edit" style={row} onPress={run(onEdit)}><Text style={rowText}>{tc("preopSummaryEditPreop")}</Text>{more}</TouchableOpacity> : null}
              {printLabel ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-print" style={row} disabled={printing} onPress={run(onPrint)}><Text style={{ ...rowText, color: colors.primary }}>🖨 {printLabel}</Text>{printing ? <ActivityIndicator size="small" color={colors.primary} /> : null}</TouchableOpacity> : null}
              {canWrite ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-handover" style={row} onPress={run(onHandover)}><Text style={rowText}>{tc("preopSummaryHandover")}…</Text>{more}</TouchableOpacity> : null}
              {actions.takeOver ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-take-over" style={row} disabled={busy} onPress={() => { void takeOver() }}><Text style={rowText}>{tc("dmTakeOver")}</Text>{busy ? <ActivityIndicator size="small" color={colors.primary} /> : null}</TouchableOpacity> : null}
              {actions.theatre ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-theatre" style={row} onPress={() => setStep("theatre")}><Text style={rowText}>{t("assignTheatre")}…</Text><Text style={{ color: colors.textMuted, fontSize: 14 }} numberOfLines={1}>{summaryCase?.theatre?.name ?? ""} ›</Text></TouchableOpacity> : null}
              {actions.plannedDate ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-planned-date" style={row} onPress={() => setStep("plannedDate")}><Text style={rowText}>{tc("dmPlannedDate")}{date ? ` · ${date.split("-").reverse().join(".")}` : ""}</Text>{more}</TouchableOpacity> : null}
              {actions.assignNurses ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-nurses" style={row} onPress={() => setStep("nurses")}><Text style={rowText}>{tc("dmCaseNurses")}</Text>{more}</TouchableOpacity> : null}
              {summaryCase ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-team" style={row} onPress={() => setStep("team")}><Text style={{ ...rowText, fontWeight: "600" }}>{tc("dmTeam")}</Text>{more}</TouchableOpacity> : null}
              {actions.cancel === "available" ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-cancel" style={row} onPress={() => { setReason(null); setNote(""); setStep("cancel") }}><Text style={{ ...rowText, color: colors.warning }}>{t("cancelProcedure")}</Text>{more}</TouchableOpacity> : null}
              {actions.undoCancel ? <TouchableOpacity accessibilityRole="button" testID="preop-summary-undo-cancel" style={row} disabled={busy} onPress={() => { void undoCancellation() }}><Text style={rowText}>{t("undoCancellation")}</Text>{busy ? <ActivityIndicator size="small" color={colors.primary} /> : null}</TouchableOpacity> : null}
              <TouchableOpacity accessibilityRole="button" style={{ ...row, justifyContent: "center" }} onPress={() => setStep(null)}><Text style={{ color: colors.textSecondary, fontSize: 16 }}>{t("cancel")}</Text></TouchableOpacity>
            </> : null}
            {step === "plannedDate" && summaryCase ? <PlannedDateStep caseId={summaryCase.id} value={date} tc={tc} onDone={done} onBack={() => setStep("menu")} /> : null}
            {step === "nurses" && summaryCase ? <CaseNursesStep caseId={summaryCase.id} tc={tc} onDone={done} onBack={() => setStep("menu")} /> : null}
            {step === "team" && summaryCase ? <CaseTeamStep caseId={summaryCase.id} tc={tc} onBack={() => setStep("menu")} /> : null}
            {step === "theatre" ? <TheatreStep current={summaryCase?.theatre?.id ?? null} theatres={theatreConfig.theatres} busy={busy} t={t} onChoose={id => { void chooseTheatre(id) }} onBack={() => setStep("menu")} /> : null}
            {step === "cancel" ? <CancelProcedureStep reason={reason} setReason={setReason} note={note} setNote={setNote} busy={busy} language={language} t={t} onConfirm={() => { void cancelProcedure() }} onBack={() => setStep("menu")} /> : null}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  )
}
