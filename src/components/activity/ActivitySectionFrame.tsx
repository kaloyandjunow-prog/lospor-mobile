import React, { type ReactNode } from "react"
import { View, type LayoutChangeEvent } from "react-native"
import { caseActivitySection } from "@lospor/core/case-activity"
import { withAlpha } from "@/theme/colors"
import { useCaseActivityHere } from "@/lib/case-activity-context"
import { useCaseActivity } from "@/lib/use-case-activity"
import { SectionLastChange } from "@/components/activity/SectionLastChange"

function useSectionKey(section: string) {
  const here = useCaseActivityHere()
  const view = useCaseActivity(here.part && here.part !== "intraop" ? here.caseId : null)
  const key = here.part && here.part !== "intraop" ? caseActivitySection(here.part, section) : null
  return { view, key }
}

/**
 * A preop/postop section that is not a card (10.15.0): while editing cues are on it gets a frame that glows in
 * the colour of the person who just changed it. Off, it is a plain View, exactly as before.
 */
export function ActivitySectionFrame({ section, onLayout, children }: { section: string; onLayout?: (event: LayoutChangeEvent) => void; children: ReactNode }) {
  const { view, key } = useSectionKey(section)
  const glowBy = key ? view.glowSection(key) : null
  const colour = glowBy ? view.colourOf(glowBy) : null
  return (
    <View
      onLayout={onLayout}
      testID={key && view.enabled ? `section-frame-${key}` : undefined}
      style={view.enabled ? {
        borderWidth: 2,
        borderColor: colour ?? "transparent",
        borderRadius: 14,
        marginHorizontal: -8,
        paddingHorizontal: 6,
        ...(colour ? { boxShadow: `0 0 18px ${withAlpha(colour, "66")}` } : {}),
      } : undefined}
    >
      {children}
    </View>
  )
}

/** The "Последна промяна" line, under a section's header. */
export function ActivitySectionLine({ section }: { section: string }) {
  const { view, key } = useSectionKey(section)
  return key ? <SectionLastChange view={view} sectionKey={key} /> : null
}
