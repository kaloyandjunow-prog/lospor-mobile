import { View, Text, TouchableOpacity } from "react-native"
import { colors, useShade } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"

// Undo/dismiss bar shown after an event is added on the Timetable tab.
// Presentational only — markup moved verbatim from cases/intraop/[id].tsx.
export function IntraopUndoBar({ text, plannedAt = null, removed = false, onUndo, onDismiss }: {
  text: string
  /** An entry for a row after now: planned for then, not added now. */
  plannedAt?: string | null
  /** After a delete: Undo puts it back (9.14.2). */
  removed?: boolean
  onUndo: () => void
  onDismiss: () => void
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  return (
    <View style={{ flexDirection:"row", alignItems:"center", gap:10,
      paddingHorizontal:12, paddingVertical:9, backgroundColor:shade("#17212a"),
      borderTopWidth:1, borderTopColor:shade("#2a3a46") }}>
      <Text style={{ color:colors.textSecondary, fontSize:12, flex:1 }} numberOfLines={1}>
        {removed
          ? tc("ubItemRemoved").replace("{text}", text)
          : plannedAt
            ? tc("ubItemPlanned").replace("{text}", text).replace("{time}", plannedAt)
            : tc("ubItemAdded").replace("{text}", text)}
      </Text>
      <TouchableOpacity accessibilityRole="button" onPress={onUndo}
        style={{ paddingHorizontal:10, paddingVertical:6, minHeight:44, justifyContent:"center", borderRadius:8,
          backgroundColor:colors.primarySoft, borderWidth:1, borderColor:colors.primary }}>
        <Text style={{ color:colors.primary, fontSize:12, fontWeight:"900" }}>{tc("ubUndo")}</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={onDismiss} style={{ minHeight:44, minWidth:44, alignItems:"center", justifyContent:"center" }}>
        <Text style={{ color:colors.textMuted, fontSize:13, fontWeight:"800" }}>{tc("ubDismiss")}</Text>
      </TouchableOpacity>
    </View>
  )
}
