import { Text, View } from "react-native"
import type { ResolvedRow } from "@lospor/core/intraop-suggestions"
import { colors } from "@/theme/colors"
import { useShade } from "@/theme/shade"

/**
 * A suggestion card row that was acted on: folded and greyed with its tick, the dose and the time. The card offers
 * the same again in a fresh row below it (Core withRepeatedDoses), so this row is never pressed.
 */
export function CardDoseRow({ row, title, clock }: { row: ResolvedRow; title: string; clock: (iso: string) => string }) {
  const shade = useShade()
  const used = row.used
  if (!used) return null
  const amount = used.lastAmount ? `${used.lastAmount} ${used.lastUnit ?? ""}`.trim() : null
  return (
    <View testID={`card-dose-${row.key}`} style={{ opacity: 0.55, flexDirection: "row", gap: 10, alignItems: "center", borderWidth: 1, borderColor: shade("#262626"), borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, marginBottom: 8 }}>
      <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.success }}>
        <Text style={{ color: shade("#ffffff"), fontSize: 12, fontWeight: "900" }}>✓</Text>
      </View>
      <Text style={{ flex: 1, color: shade("#f1f5f9"), fontSize: 15, fontWeight: "700" }}>{title}</Text>
      <Text testID={`card-used-${row.key}`} style={{ color: shade("#86efac"), fontSize: 13 }}>{[amount, clock(used.lastTs)].filter(Boolean).join(" · ")}</Text>
    </View>
  )
}
