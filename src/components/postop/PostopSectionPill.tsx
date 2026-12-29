import React from "react"
import { Pressable, Text, View, type LayoutChangeEvent } from "react-native"
import { ActivityChip } from "@/components/activity/ActivityChip"
import { useCaseActivity } from "@/lib/use-case-activity"
import { colors, withAlpha } from "@/theme/colors"

/**
 * One section in the postop strip: a red dot where a field needed to finalise is empty, and, with editing cues on
 * (10.15.0), the people on that section above its corner.
 */
export function PostopSectionPill({ caseId, section, active, onPress, onLayout }: {
  caseId: string
  section: { key: string; label: string; required: boolean; missing: boolean }
  active: boolean
  onPress: () => void
  onLayout: (event: LayoutChangeEvent) => void
}) {
  const activity = useCaseActivity(caseId)
  const here = activity.enabled ? activity.peopleAt(`postop:${section.key}`) : []
  return (
    <View style={{ paddingTop: activity.enabled ? 10 : 0 }} onLayout={onLayout}>
      <Pressable accessibilityRole="button"
        testID={`postop-pill-${section.key}`}
        onPress={onPress}
        style={{
          minHeight: 40,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: active ? withAlpha(colors.primary, "AA") : colors.border,
          backgroundColor: active ? colors.primarySoft : colors.surfaceRaised,
          paddingHorizontal: 15,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        }}
      >
        <Text style={{ color: active ? colors.primary : colors.textSecondary, fontSize: 13, fontWeight: "900" }}>
          {section.label}{section.required ? <Text style={{ color: colors.danger }}> *</Text> : null}
        </Text>
        {section.missing ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger }} /> : null}
      </Pressable>
      {here.length ? (
        <View pointerEvents="none" testID={`postop-people-${section.key}`} style={{ position: "absolute", top: 0, right: -6, flexDirection: "row", gap: 2 }}>
          {here.slice(0, 2).map(person => <ActivityChip key={person.userId} name={person.name} colour={activity.colourOf(person.userId)} size="small" short />)}
        </View>
      ) : null}
    </View>
  )
}
