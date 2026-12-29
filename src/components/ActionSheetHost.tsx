import { useSyncExternalStore, type ReactNode } from "react"
import { Text, Pressable, ScrollView, TouchableOpacity } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import {
  subscribeActionSheet,
  getActionSheetSnapshot,
  dismissActionSheet,
  type SheetAction,
} from "@/lib/action-sheet-store"
import { usePreferences } from "@/lib/preferences-context"
import { sidewaysView, useSidewaysViewOpen } from "@/lib/sideways-view"
import { SidewaysFrame } from "@/components/intraop/SidewaysFrame"
import { colors } from "@/theme/colors"

// Web-only in-app action sheet. On native, actionSheet() uses Alert.alert and
// this host stays idle (snapshot never set). Mounted once in the root layout.
export function ActionSheetHost() {
  const { t } = usePreferences()
  const req = useSyncExternalStore(subscribeActionSheet, getActionSheetSnapshot, getActionSheetSnapshot)
  // 10.13.0: a menu opened from the intraop lane view is drawn sideways like it, at the side; a choice made
  // there brings the cockpit back upright, where whatever the choice opens next is drawn.
  const sideways = useSidewaysViewOpen()
  if (!req) return null

  const run = (action: SheetAction) => {
    dismissActionSheet()
    if (sideways && !action.cancel) sidewaysView.close()
    action.onPress?.()
  }

  const cancelAction = req.actions.find((a) => a.cancel)
  const mainActions = req.actions.filter((a) => !a.cancel)
  // Closing the sheet any other way is its cancel: a caller waiting on the
  // answer (the allergy check) must hear "no", not nothing.
  const cancel = () => (cancelAction ? run(cancelAction) : dismissActionSheet())

  const body = (
    <>
      {req.title ? (
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "800", marginBottom: req.message ? 4 : 14 }}>
          {req.title}
        </Text>
      ) : null}
      {req.message ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 14 }}>{req.message}</Text>
      ) : null}

      {mainActions.map((a, i) => (
        <TouchableOpacity accessibilityRole="button"
          key={`${a.label}-${i}`}
          onPress={() => run(a)}
          style={{
            paddingVertical: sideways ? 12 : 14,
            paddingHorizontal: 12,
            borderRadius: 12,
            backgroundColor: colors.surfacePressed,
            marginBottom: 8,
          }}
        >
          <Text
            style={{
              color: a.destructive ? colors.danger : colors.textPrimary,
              fontSize: 15,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            {a.label}
          </Text>
        </TouchableOpacity>
      ))}

      <TouchableOpacity accessibilityRole="button"
        onPress={cancel}
        style={{ paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginTop: 4 }}
      >
        <Text style={{ color: colors.textMuted, fontSize: 15, fontWeight: "700", textAlign: "center" }}>
          {cancelAction?.label ?? t("cancel")}
        </Text>
      </TouchableOpacity>
    </>
  )

  if (sideways) {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={cancel}>
        <SidewaysFrame>
          <SidewaysBackdrop onPress={cancel}>
            <Pressable
              testID="action-sheet-sideways"
              style={{ backgroundColor: colors.surfaceRaised, borderRadius: 18, width: 320, maxHeight: "94%", marginRight: 16 }}
              onPress={() => {}}
            >
              <ScrollView contentContainerStyle={{ padding: 16 }}>{body}</ScrollView>
            </Pressable>
          </SidewaysBackdrop>
        </SidewaysFrame>
      </Modal>
    )
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <Pressable
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "flex-end" }}
        onPress={cancel}
      >
        <Pressable accessibilityRole="button"
          style={{
            backgroundColor: colors.surfaceRaised,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            padding: 18,
            paddingBottom: 36,
            alignSelf: "center",
            width: "100%",
            maxWidth: 430,
          }}
          onPress={() => {}}
        >
          {body}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function SidewaysBackdrop({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button"
      style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "flex-end" }}
      onPress={onPress}
    >
      {children}
    </Pressable>
  )
}
