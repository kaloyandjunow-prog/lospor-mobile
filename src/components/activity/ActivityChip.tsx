import React from "react"
import { Text, View } from "react-native"
import { caseActivityInitials, caseActivityShortName } from "@lospor/core/case-activity"
import { colors } from "@/theme/colors"

/**
 * A person in the case, in their colour (10.15.0): initials in a dot, then the name. `size` small is the
 * chip that sits on a tab or a lane; `initialsOnly` is the tag on an entry that person just changed.
 */
export function ActivityChip({ name, label, colour, size = "regular", short = false, initialsOnly = false, testID }: {
  name: string
  /** Shown instead of the name ("вие"); the initials stay the person's. */
  label?: string
  colour: string
  size?: "small" | "regular"
  short?: boolean
  initialsOnly?: boolean
  testID?: string
}) {
  const small = size === "small"
  const initials = caseActivityInitials(name)
  if (initialsOnly) {
    return (
      <View testID={testID} style={{ backgroundColor: colour, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 }}>
        <Text style={{ color: colors.background, fontSize: 12, fontWeight: "900" }}>{initials}</Text>
      </View>
    )
  }
  const dot = small ? 20 : 24
  return (
    <View
      testID={testID}
      accessibilityLabel={name}
      style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: small ? 4 : 6, backgroundColor: colour, borderRadius: 999, paddingLeft: small ? 2 : 3, paddingRight: small ? 7 : 9, paddingVertical: small ? 1 : 3 }}
    >
      <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: "rgba(0,0,0,0.2)", alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: colors.background, fontSize: 12, fontWeight: "900" }}>{initials}</Text>
      </View>
      <Text numberOfLines={1} style={{ color: colors.background, fontSize: 12, fontWeight: "800" }}>{label ?? (short ? caseActivityShortName(name) : name)}</Text>
    </View>
  )
}
