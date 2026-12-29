import { Text, TextInput, View } from "react-native"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { CASE_NOTES_MAX, useCaseNotes } from "@/lib/use-case-notes"
import { useShade } from "@/theme/shade"

export { CASE_NOTES_MAX }

/**
 * The case's notes (10.10, as on the web's case code): one free-text box for the whole case, saved a moment after
 * typing stops. A case closed or cancelled shows its notes without editing; a refusal (another clinician holds the
 * case, a rule on the server) says so under the box and the text stays for the next try.
 */
export function CaseNotesField({ caseId, tc }: { caseId: string; tc: (key: ClinicalStringKey) => string }) {
  const shade = useShade()
  const { notes, readOnly, error, change } = useCaseNotes(caseId, {
    failed: tc("caseNotesNotSaved"), question: tc("caseNotesChangedElsewhere"), keep: tc("caseNotesKeepTheirs"), replace: tc("caseNotesRecordMine"),
  })

  if (notes == null || (readOnly && !notes)) return null
  return (
    <View testID="case-notes" style={{ marginTop:20 }}>
      <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1.2,
        textTransform:"uppercase", marginBottom:8 }}>{tc("caseNotesTitle")}</Text>
      <TextInput
        testID="case-notes-input"
        value={notes}
        onChangeText={change}
        editable={!readOnly}
        multiline
        maxLength={CASE_NOTES_MAX}
        placeholder={readOnly ? undefined : tc("caseNotesHint")}
        placeholderTextColor={shade("#475569")}
        style={{ minHeight:96, backgroundColor:shade("#111111"), color:shade("#f8fafc"), borderRadius:10, padding:12,
          fontSize:15, borderWidth:1, borderColor:shade("#3e3e3e"), textAlignVertical:"top" }}
      />
      <View style={{ flexDirection:"row", justifyContent:"space-between", marginTop:4, gap:8 }}>
        <Text testID="case-notes-error" style={{ flex:1, color:shade("#f87171"), fontSize:12, fontWeight:"700" }}>{error ?? ""}</Text>
        {readOnly ? null : (
          <Text testID="case-notes-count" style={{ color:shade("#64748b"), fontSize:12, fontVariant:["tabular-nums"] }}>{notes.length}/{CASE_NOTES_MAX}</Text>
        )}
      </View>
    </View>
  )
}
