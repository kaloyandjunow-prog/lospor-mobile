import React from "react"
import { Text, View } from "react-native"
import { caseActivityText, caseActivityTime } from "@lospor/core/case-activity"
import { colors } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import type { CaseActivityView } from "@/lib/use-case-activity"
import { ActivityChip } from "@/components/activity/ActivityChip"

/** "Последна промяна: [Мария Иванова] 08:40" on a preop/postop section (10.15.0). */
export function SectionLastChange({ view, sectionKey }: { view: CaseActivityView; sectionKey: string }) {
  const { language } = usePreferences()
  const change = view.section(sectionKey)
  if (!view.enabled || !change) return null
  const text = caseActivityText(language === "bg" ? "bg" : "en")
  const you = view.isYou(change.by)
  return (
    <View testID={`section-last-change-${sectionKey}`} style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{`${text.lastChange}:`}</Text>
      <ActivityChip name={view.nameOf(change.by)} label={you ? text.you : undefined} colour={view.colourOf(change.by)} size="small" />
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{caseActivityTime(change.at)}</Text>
    </View>
  )
}
