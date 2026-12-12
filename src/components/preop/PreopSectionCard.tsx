import type { ReactNode } from "react"
import { Text, View } from "react-native"
import { caseActivitySection } from "@lospor/core/case-activity"
import { colors, useThemeRefresh, withAlpha } from "@/theme/colors"
import { useCaseActivityHere } from "@/lib/case-activity-context"
import { useCaseActivity } from "@/lib/use-case-activity"
import { SectionLastChange } from "@/components/activity/SectionLastChange"

export function PreopSectionCard({ title, subtitle, children, onLayout, visible = true, activitySection }: {
  title: string
  subtitle?: string
  children: ReactNode
  onLayout?: (y: number) => void
  visible?: boolean
  /**
   * The section key ("airway"), for editing cues (10.15.0): who changed it last, and a glow in their
   * colour while another person's change is new. Inside a CaseActivityScope only.
   */
  activitySection?: string
}) {
  useThemeRefresh()
  const here = useCaseActivityHere()
  const view = useCaseActivity(activitySection && here.part !== "intraop" ? here.caseId : null)
  if (!visible) return null
  const key = activitySection && here.part && here.part !== "intraop" ? caseActivitySection(here.part, activitySection) : null
  const glowBy = key ? view.glowSection(key) : null
  const glowColour = glowBy ? view.colourOf(glowBy) : null
  return (
    <View
      onLayout={(event) => onLayout?.(event.nativeEvent.layout.y)}
      testID={key ? `section-card-${key}` : undefined}
      style={{
        backgroundColor: colors.surfaceRaised,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: glowColour ? 2 : 1,
        borderColor: glowColour ?? colors.border,
        ...(glowColour ? { boxShadow: `0 0 18px ${withAlpha(glowColour, "66")}` } : {}),
        padding: glowColour ? 15 : 16,
        marginBottom: 16,
      }}
    >
      <Text style={{ color: colors.textPrimary, fontSize: 21, fontWeight: "900" }}>{title}</Text>
      {key ? <SectionLastChange view={view} sectionKey={key} /> : null}
      {subtitle ? <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 4, marginBottom: 12 }}>{subtitle}</Text> : <View style={{ height: 10 }} />}
      {children}
    </View>
  )
}
