import React from "react"
import { Pressable, Text, View } from "react-native"
import { casePresenceLabel } from "@lospor/core/case-presence"
import { caseActivityInitials, caseActivityText } from "@lospor/core/case-activity"
import { colors } from "@/theme/colors"
import { actionSheet } from "@/lib/notify"
import { usePreferences } from "@/lib/preferences-context"
import { useCaseActivityStore } from "@/lib/case-activity-store"
import { useCaseActivity, useCaseActivitySectionLabel } from "@/lib/use-case-activity"

const SHOWN = 3

/**
 * Who else has the case open (10.8.0): a circle with initials per person in the screen's header, beside its buttons.
 * It takes no line of its own, so nothing on the screen moves when somebody comes or goes. A tap names them and,
 * while the hospital has editing cues on (10.15.0), says where in the case each one is. Not a lock: only a notice.
 */
export function CasePresenceBanner({ caseId, enabled = true, testID = "case-presence" }: { caseId: string; enabled?: boolean; testID?: string }) {
  const { language, tc } = usePreferences()
  const lang = language === "bg" ? "bg" : "en"
  const { presence } = useCaseActivityStore(caseId, enabled)
  const activity = useCaseActivity(enabled ? caseId : null)
  const sectionLabel = useCaseActivitySectionLabel()

  const label = activity.enabled ? "" : casePresenceLabel(presence, lang)
  const others = presence?.people.filter(person => !person.you) ?? []
  const people = activity.enabled
    ? activity.others.map(person => ({ key: person.userId, name: person.name, colour: activity.colourOf(person.userId), section: person.section }))
    // Without cues: the others, or the reader's own second screen.
    : label ? (others.length > 0 ? others : presence!.people).map((person, index) => ({ key: `${index}`, name: person.name, colour: colors.primary, section: null })) : []
  if (people.length === 0) return null

  const lines = people.map(person => person.section ? `${person.name} — ${sectionLabel(person.section)}` : person.name)
  const title = activity.enabled ? caseActivityText(lang).inCaseNow : label
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={activity.enabled ? `${title}: ${lines.join(", ")}` : title}
      onPress={() => actionSheet(title, activity.enabled ? lines.join("\n") : undefined, [{ label: tc("calmClose"), cancel: true }])}
      style={{ minWidth: 44, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
    >
      {people.slice(0, SHOWN).map((person, index) => (
        <View key={person.key} testID={`${testID}-person-${person.key}`} style={{
          width: 32, height: 32, borderRadius: 16, marginLeft: index ? -8 : 0, alignItems: "center", justifyContent: "center",
          backgroundColor: person.colour, borderWidth: 2, borderColor: colors.background,
        }}>
          <Text style={{ color: colors.background, fontSize: 12, fontWeight: "900" }}>{caseActivityInitials(person.name)}</Text>
        </View>
      ))}
      {people.length > SHOWN ? <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "800", marginLeft: 3 }}>{`+${people.length - SHOWN}`}</Text> : null}
    </Pressable>
  )
}
