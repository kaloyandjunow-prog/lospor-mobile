import { useCallback, useMemo } from "react"
import {
  CASE_ACTIVITY_PALETTE,
  caseActivityColourIndex,
  caseActivityColourIndexes,
  splitCaseActivitySection,
  type CaseActivityEntryAuthor,
  type CaseActivitySectionChange,
} from "@lospor/core/case-activity"
import type { CasePresencePerson } from "@lospor/core/case-presence"
import { colors } from "@/theme/colors"
import { useShade } from "@/theme/shade"
import { useCaseActivityStore } from "@/lib/case-activity-store"
import { localizedPreopSectionLabels } from "@/lib/preop-section-labels"
import { usePreferences } from "@/lib/preferences-context"

export type ActivityPerson = CasePresencePerson & { userId: string }

export type CaseActivityView = {
  /** The hospital shows who is editing what (Status); false shows nothing new. */
  enabled: boolean
  /** The other people in the case now, each with where they are. */
  others: ActivityPerson[]
  /** The reader's own user id, once the server has said. */
  you: string | null
  colourOf: (userId: string | null | undefined) => string
  nameOf: (userId: string | null | undefined) => string
  isYou: (userId: string | null | undefined) => boolean
  /** The others whose screen is on this section ("preop:airway") or part ("intraop"). */
  peopleAt: (section: string) => ActivityPerson[]
  entry: (id: string) => CaseActivityEntryAuthor | null
  section: (key: string) => CaseActivitySectionChange | null
  /** Who changed this a moment ago, while it glows; null otherwise. */
  glowEntry: (id: string) => string | null
  glowSection: (key: string) => string | null
  glowField: (key: string) => string | null
  /** The glowing entries as the store holds them: the same object until something starts or stops glowing. */
  glowEntries: Readonly<Record<string, string>>
}

/** Editing cues for a case, ready to draw: colours in the current theme, names, who is where. */
export function useCaseActivity(caseId: string | null | undefined): CaseActivityView {
  const snapshot = useCaseActivityStore(caseId)
  const shade = useShade()
  const { presence, activity, glow } = snapshot
  const enabled = presence?.activity === true
  const people = useMemo(() => (enabled ? presence?.people ?? [] : []).filter((person): person is ActivityPerson => !!person.userId), [enabled, presence])
  const you = people.find(person => person.you)?.userId ?? activity?.you ?? null
  const others = useMemo(() => people.filter(person => !person.you), [people])
  const assigned = useMemo(() => caseActivityColourIndexes(people.map(person => person.userId), you), [people, you])

  const isYou = useCallback((userId: string | null | undefined) => !!userId && userId === you, [you])
  const colourOf = useCallback((userId: string | null | undefined) => {
    if (!userId) return colors.textMuted
    if (userId === you) return colors.primary
    return shade(CASE_ACTIVITY_PALETTE[caseActivityColourIndex(userId, assigned)])
  }, [assigned, shade, you])
  const nameOf = useCallback((userId: string | null | undefined) => {
    if (!userId) return "?"
    return activity?.names[userId] ?? people.find(person => person.userId === userId)?.name ?? "?"
  }, [activity, people])
  const peopleAt = useCallback((section: string) => others.filter(person => {
    if (!person.section) return false
    if (person.section === section) return true
    // Asking for a part ("intraop") counts everyone anywhere in it.
    return !section.includes(":") && splitCaseActivitySection(person.section).part === section
  }), [others])

  return {
    enabled,
    you,
    others,
    colourOf,
    nameOf,
    isYou,
    peopleAt,
    entry: id => (enabled ? activity?.entries[id] ?? null : null),
    section: key => (enabled ? activity?.sections[key] ?? null : null),
    glowEntry: id => (enabled ? glow.entries[id] ?? null : null),
    glowSection: key => (enabled ? glow.sections[key] ?? null : null),
    glowField: key => (enabled ? glow.fields[key] ?? null : null),
    glowEntries: glow.entries,
  }
}

/** "Дихателни пътища", "Лекарства", "Постоперативно": where a person is, in words. */
export function useCaseActivitySectionLabel(): (section: string | null | undefined) => string {
  const { tc } = usePreferences()
  return useCallback((section: string | null | undefined) => {
    const { part, section: key } = splitCaseActivitySection(section)
    if (!part) return ""
    if (part === "preop") {
      const label = key ? localizedPreopSectionLabels(tc).find(item => item.key === key)?.label : null
      return label ?? tc("activityPartPreop")
    }
    if (part === "postop") {
      const labels: Record<string, string> = {
        vitals: tc("postopSectionVitals"), score: tc("postopSectionScore"), pain: tc("postopSectionPain"), discharge: tc("postopSectionDischarge"),
      }
      return (key && labels[key]) || tc("activityPartPostop")
    }
    const lanes: Record<string, string> = {
      vitals: tc("activityLaneVitals"), drugs: tc("activityLaneDrugs"), infusions: tc("activityLaneInfusions"),
      fluids: tc("activityLaneFluids"), agents: tc("activityLaneAgents"), events: tc("activityLaneEvents"),
    }
    return (key && lanes[key]) || tc("activityPartIntraop")
  }, [tc])
}
