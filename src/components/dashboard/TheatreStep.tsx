import { ActivityIndicator, Text, TouchableOpacity } from "react-native"
import type { TranslationKey } from "@/lib/preferences-context"
import { OverflowCueScrollView } from "@/components/intraop/OverflowCueScrollView"
import { colors } from "@/theme/colors"

/** The operating theatre list of a case menu (10.0.0): the dashboard's and the preop summary's. */
export function TheatreStep({ current, theatres, busy, t, onChoose, onBack }: {
  current: string | null
  theatres: { id: string; name: string }[]
  busy: boolean
  t: (key: TranslationKey) => string
  onChoose: (theatreId: string | null) => void
  onBack: () => void
}) {
  const rows = [...theatres, ...(current ? [{ id: "", name: t("noTheatre") }] : [])]
  return <>
    <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "800", marginBottom: 4 }}>{t("theatreLabel")}</Text>
    <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 12 }}>{t("theatreChangeableNote")}</Text>
    <OverflowCueScrollView testID="theatre-sheet" style={{ maxHeight: 360, flexShrink: 1 }} scrollViewStyle={{ maxHeight: 360 }}>
      {theatres.length === 0 ? <Text style={{ color: colors.textMuted, fontSize: 14, marginBottom: 16 }}>{t("noTheatresConfigured")}</Text> : null}
      {rows.map(item => {
        const chosen = (current ?? "") === item.id
        return <TouchableOpacity key={item.id || "none"} accessibilityRole="button" style={{ paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", justifyContent: "space-between" }} onPress={() => onChoose(item.id || null)} disabled={busy}>
          <Text style={{ color: chosen ? colors.primary : colors.textPrimary, fontSize: 15, fontWeight: chosen ? "800" : "600", fontStyle: item.id ? "normal" : "italic" }}>{item.name}</Text>
          {chosen ? <Text style={{ color: colors.primary, fontSize: 15, fontWeight: "800" }}>✓</Text> : null}
        </TouchableOpacity>
      })}
    </OverflowCueScrollView>
    {busy ? <ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} /> : null}
    <TouchableOpacity accessibilityRole="button" style={{ paddingVertical: 16, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border, alignItems: "center" }} onPress={onBack}><Text style={{ color: colors.textSecondary, fontSize: 16 }}>{t("back")}</Text></TouchableOpacity>
  </>
}
