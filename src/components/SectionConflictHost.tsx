import { useEffect, useSyncExternalStore } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { useAuth } from "@/lib/auth-context"
import { usePreferences } from "@/lib/preferences-context"
import { answerConflict, currentConflictQuestion, dropConflictQuestions, setConflictHandler, subscribeConflictQuestion } from "@/lib/section-conflict-store"
import { colors } from "@/theme/colors"

/**
 * "Which one stays?" for a field changed here and on another device (10.21.1). Mounted once at the root: the edit may have
 * been made offline, and is asked about when the connection is back, whatever screen is open then.
 */
export function SectionConflictHost() {
  const { state } = useAuth()
  const { language } = usePreferences()
  const question = useSyncExternalStore(subscribeConflictQuestion, currentConflictQuestion, currentConflictQuestion)
  const signedIn = state === "authenticated"
  useEffect(() => {
    if (!signedIn) return
    // Read only when there is a conflict: it brings the forms with it, which the opening of the app must not wait for (and
    // whose schema library tries an eval, refused by the deployed policy). A failed read leaves the edit queued.
    setConflictHandler(async info => (await import("@/lib/section-conflict")).settleSectionConflict(info, language === "bg" ? "bg" : "en"))
    return () => setConflictHandler(null)
  }, [signedIn, language])
  useEffect(() => { if (!signedIn) dropConflictQuestions() }, [signedIn])
  if (!question || !signedIn) return null

  const button = (testID: string, label: string, onPress: () => void) => (
    <TouchableOpacity testID={testID} accessibilityRole="button" onPress={onPress}
      style={{ minHeight: 48, justifyContent: "center", paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surfacePressed, marginTop: 8 }}>
      <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "700", textAlign: "center" }}>{label}</Text>
    </TouchableOpacity>
  )
  return (
    // The back button answers as on the vital signs: what is recorded stays. A tap beside the window answers nothing.
    <Modal visible transparent animationType="fade" onRequestClose={() => answerConflict("keep")}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "flex-end" }}>
        <View testID="section-conflict" style={{ backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 28 }}>
          <Text testID="section-conflict-message" style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "800", marginBottom: 6 }}>{question.message}</Text>
          {button("section-conflict-keep", question.keep, () => answerConflict("keep"))}
          {button("section-conflict-replace", question.replace, () => answerConflict("replace"))}
        </View>
      </View>
    </Modal>
  )
}
