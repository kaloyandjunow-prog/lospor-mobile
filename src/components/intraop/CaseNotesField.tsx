import { useEffect, useRef, useState } from "react"
import { Text, TextInput, View } from "react-native"
import { apiFetch, apiJson } from "@/lib/api"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { refusalReason } from "@/lib/server-message"
import { useShade } from "@/theme/shade"

/** What the API keeps of a case note (it trims to this length). */
export const CASE_NOTES_MAX = 1000

/**
 * The case's notes (10.10, as on the web's case code): one free-text box for the whole case, saved a moment after
 * typing stops. A case closed or cancelled shows its notes without editing; a refusal (another clinician holds the
 * case, a rule on the server) says so under the box and the text stays for the next try.
 */
export function CaseNotesField({ caseId, tc }: { caseId: string; tc: (key: ClinicalStringKey) => string }) {
  const shade = useShade()
  const [notes, setNotes] = useState<string | null>(null)
  const [readOnly, setReadOnly] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let live = true
    apiJson<{ notes?: string | null; status?: string; finalizedAt?: string | null }>(`/api/cases/${caseId}`)
      .then(data => {
        if (!live) return
        setNotes(data.notes ?? "")
        setReadOnly(data.status === "COMPLETE" || data.status === "CANCELLED" || !!data.finalizedAt)
      })
      .catch(() => { if (live) setNotes(current => current ?? "") })
    return () => { live = false; if (timer.current) clearTimeout(timer.current) }
  }, [caseId])

  function change(value: string) {
    const next = value.slice(0, CASE_NOTES_MAX)
    setNotes(next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      void apiFetch(`/api/cases/${caseId}`, { method: "PATCH", body: JSON.stringify({ notes: next }) })
        .then(async response => setError(response.ok ? null : (await refusalReason(response)) ?? tc("caseNotesNotSaved")))
        .catch(() => setError(tc("caseNotesNotSaved")))
    }, 800)
  }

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
