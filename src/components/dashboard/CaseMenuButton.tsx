import { Text, TouchableOpacity } from "react-native"
import { colors } from "@/theme/colors"
import { caseTeamLabel } from "@lospor/core/case-team"

/** The case's menu (Delete, Share, Anaesthesia team, ...) by a tap, not only a long press. */
export function CaseMenuButton({ caseId, label, onPress }: { caseId: string; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} testID={`case-menu-${caseId}`}
      onPress={onPress} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      style={{ minWidth: 44, minHeight: 44, marginVertical: -12, marginRight: -10, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: colors.textSecondary, fontSize: 20, fontWeight: "800" }}>⋯</Text>
    </TouchableOpacity>
  )
}

/** Who is on the case, under its row (10.9.0): the doctor, then the anaesthesia nurses. Nothing when nobody is named. */
export function CaseTeamText({ doctor, nurses, language }: { doctor?: string | null; nurses?: { user?: { name?: string | null } | null }[]; language: string }) {
  const team = caseTeamLabel(doctor, (nurses ?? []).map(nurse => nurse.user?.name), language === "bg" ? "bg" : "en")
  return team ? <Text testID="case-row-team" style={{ color: colors.textMuted, fontSize: 12 }} numberOfLines={1}>{team}</Text> : null
}
