import { usePreferences } from "@/lib/preferences-context"
import { Animated, Pressable, Text, View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native"
import type { RefObject } from "react"
import Ionicons from "@expo/vector-icons/Ionicons"
import { colors, withAlpha } from "@/theme/colors"
import type { PreopSection } from "@/lib/preop-form-schema"
import { OverflowCueScrollView } from "@/components/intraop/OverflowCueScrollView"
import { AppHeader } from "@/components/AppHeader"
import { ActivityChip } from "@/components/activity/ActivityChip"
import { useCaseActivityHere } from "@/lib/case-activity-context"
import { useCaseActivity } from "@/lib/use-case-activity"

export function PreopSectionRail({ labels, activeSection, sectionRailRef, headerAnim, primaryHeaderHeight, insetTop, headerHidden, title, homeLabel, onHome, onOverview, overviewLabel, onJump, onPillLayout }: {
  labels: { key: PreopSection; label: string }[]
  activeSection: PreopSection
  sectionRailRef: RefObject<ScrollViewInstance | null>
  headerAnim: Animated.Value
  primaryHeaderHeight: number
  insetTop: number
  /** The primary header has scrolled away: the rail then carries its own Home button. */
  headerHidden: boolean
  title: string
  homeLabel: string
  onHome: () => void
  /** Back to the sections as tiles. In the strip since 10.19.2: as a floating button it covered the fields and "Done". */
  onOverview: () => void
  overviewLabel: string
  onJump: (section: PreopSection) => void
  onPillLayout: (section: PreopSection, event: LayoutChangeEvent) => void
}) {
  // Editing cues (10.15.0): who else is on each section, as a chip on its tab.
  const here = useCaseActivityHere()
  const { language } = usePreferences()
  const activity = useCaseActivity(here.part === "preop" ? here.caseId : null)
  return <>
    <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 30, height: primaryHeaderHeight, overflow: "hidden", backgroundColor: colors.background, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -primaryHeaderHeight] }) }] }}>
      {/* The universal header: Home and Settings stay at the top of the screen while the form is untouched. */}
      <AppHeader title={title} showNewCase={false} caseId={here.part === "preop" ? here.caseId : null} />
    </Animated.View>
    <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 29, backgroundColor: colors.background, paddingTop: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [12, insetTop + 10] }), paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [primaryHeaderHeight, 0] }) }] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {/* Home lives in the header at the top; this copy exists only once the header has scrolled away, so there is never a second Home button on screen. */}
        {headerHidden ? (
          <Pressable
            onPress={onHome}
            accessibilityRole="button"
            accessibilityLabel={homeLabel}
            style={{
              marginLeft: 20,
              width: 38,
              height: 38,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.surfaceRaised,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Ionicons name="home-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : <View style={{ width: 10 }} />}
        <Pressable testID="preop-overview-button" onPress={onOverview} accessibilityRole="button" accessibilityLabel={overviewLabel}
          style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
          <Ionicons name="grid-outline" size={20} color={colors.background} />
        </Pressable>
        <OverflowCueScrollView
          horizontal
          scrollRef={sectionRailRef}
          style={{ flex: 1 }}
          edgeColor={colors.background}
          cueColor={colors.textSecondary}
          startLabel={language === "bg" ? "Разделите наляво" : "Scroll sections left"}
          endLabel={language === "bg" ? "Разделите надясно" : "Scroll sections right"}
          contentContainerStyle={{ paddingRight: 20, gap: 10 }}
        >
        {labels.map(section => {
          const isActive = activeSection === section.key
          const peopleHere = activity.enabled ? activity.peopleAt(`preop:${section.key}`) : []
          return <View key={section.key} style={{ alignItems: "center", paddingTop: activity.enabled ? 10 : 0 }} onLayout={event => onPillLayout(section.key, event)}>
            <Pressable accessibilityRole="button" onPress={() => onJump(section.key)} style={{ minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: isActive ? withAlpha(colors.primary, "AA") : colors.border, backgroundColor: isActive ? colors.primarySoft : colors.surfaceRaised, paddingHorizontal: 17, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: isActive ? colors.primary : colors.textSecondary, fontSize: 13, fontWeight: "900" }}>{section.label}</Text>
            </Pressable>
            {isActive && <View style={{ height: 2, borderRadius: 1, backgroundColor: colors.primary, width: "80%", marginTop: 3 }} />}
            {peopleHere.length ? (
              <View pointerEvents="none" testID={`section-people-${section.key}`} style={{ position: "absolute", top: 0, right: -6, flexDirection: "row", gap: 2 }}>
                {peopleHere.slice(0, 2).map(person => <ActivityChip key={person.userId} name={person.name} colour={activity.colourOf(person.userId)} size="small" short />)}
              </View>
            ) : null}
          </View>
        })}
        </OverflowCueScrollView>
      </View>
    </Animated.View>
  </>
}
