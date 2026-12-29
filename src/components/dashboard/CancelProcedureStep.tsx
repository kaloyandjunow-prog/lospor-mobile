import { ActivityIndicator, Text, TextInput, TouchableOpacity } from "react-native"
import { CANCELLATION_REASONS, type CancellationReason } from "@lospor/core/case-cancellation"
import { OverflowCueScrollView } from "@/components/intraop/OverflowCueScrollView"
import { colors, withAlpha } from "@/theme/colors"
import type { TranslationKey } from "@/lib/preferences-context"

/**
 * The cancel-the-procedure step (10.0.0): a reason, a note ("Other" needs
 * one), and the confirmation. Shared by the dashboard's case menu and the
 * preop summary (2026-12-11).
 */
export function CancelProcedureStep({ reason, setReason, note, setNote, busy, language, t, onConfirm, onBack }: {
  reason: CancellationReason | null
  setReason: (reason: CancellationReason) => void
  note: string
  setNote: (note: string) => void
  busy: boolean
  language: "en" | "bg"
  t: (key: TranslationKey) => string
  onConfirm: () => void
  onBack: () => void
}) {
  const incomplete = !reason || (reason === "OTHER" && !note.trim())
  return <>
    <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "800", marginBottom: 4 }}>{t("cancelProcedureTitle")}</Text>
    <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 12 }}>{t("cancelProcedureExplain")}</Text>
    <OverflowCueScrollView testID="cancel-sheet" style={{ maxHeight: 320, flexShrink: 1 }} scrollViewStyle={{ maxHeight: 320 }} keyboardShouldPersistTaps="handled">
      {CANCELLATION_REASONS.map(item => {
        const chosen = reason === item.code
        return (
          <TouchableOpacity key={item.code} accessibilityRole="radio" accessibilityState={{ selected: chosen }} style={{ paddingVertical: 13, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", justifyContent: "space-between" }} onPress={() => setReason(item.code)}>
            <Text style={{ color: chosen ? colors.primary : colors.textPrimary, fontSize: 15, fontWeight: chosen ? "800" : "600" }}>{language === "bg" ? item.labelBg : item.labelEn}</Text>
            {chosen ? <Text style={{ color: colors.primary, fontSize: 15, fontWeight: "800" }}>✓</Text> : null}
          </TouchableOpacity>
        )
      })}
      <TextInput value={note} onChangeText={setNote} maxLength={500} placeholder={reason === "OTHER" ? t("cancellationNoteRequired") : t("cancellationNote")} placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, color: colors.textPrimary, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginTop: 10 }} />
    </OverflowCueScrollView>
    <TouchableOpacity accessibilityRole="button" testID="cancel-confirm" style={{ paddingVertical: 15, marginTop: 12, borderRadius: 12, alignItems: "center", backgroundColor: withAlpha(colors.warning, "22"), borderWidth: 1, borderColor: withAlpha(colors.warning, "66"), opacity: incomplete ? 0.5 : 1 }} onPress={onConfirm} disabled={busy || incomplete}>
      {busy ? <ActivityIndicator color={colors.warning} /> : <Text style={{ color: colors.warning, fontSize: 16, fontWeight: "800" }}>{t("confirmCancelProcedure")}</Text>}
    </TouchableOpacity>
    <TouchableOpacity accessibilityRole="button" style={{ paddingVertical: 14, alignItems: "center" }} onPress={onBack}><Text style={{ color: colors.textSecondary, fontSize: 16 }}>{t("back")}</Text></TouchableOpacity>
  </>
}
