import { useMemo, useState } from "react"
import { Pressable, Text, TextInput, View } from "react-native"
import { displayClinicalCode } from "@/lib/clinical-display"
import { getLabByName, searchLabs } from "@/lib/labs"
import { colors } from "@/theme/colors"

/**
 * The test of a scanned lab row (10.16.0): chosen from the library by search,
 * never typed as a name. A name the library does not have -- the AI's reading
 * of a row with no match -- shows in amber until a test is chosen.
 */
export function LabTestPickerField({ test, onChange, language, searchLabel, notInListLabel, testID }: {
  test: string
  onChange: (test: string) => void
  language: string
  searchLabel: string
  notInListLabel: string
  testID: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const results = useMemo(() => (query.trim().length >= 2 ? searchLabs(query).slice(0, 8) : []), [query])
  const known = getLabByName(test) !== undefined
  return (
    <View style={{ gap: 6 }}>
      <Pressable testID={`${testID}-test`} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { setQuery(""); setOpen(!open) }}
        style={{ backgroundColor: colors.surface, borderRadius: 10, borderCurve: "continuous", paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: known ? colors.border : colors.warning }}>
        <Text style={{ color: known ? colors.textPrimary : colors.warning, fontWeight: "800" }}>
          {(known ? displayClinicalCode("labTest", test, language, { label: test }) : test || searchLabel) + " ▾"}
        </Text>
        {!known ? <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "700", marginTop: 2 }}>{notInListLabel}</Text> : null}
      </Pressable>
      {open ? (
        <View style={{ gap: 6 }}>
          <TextInput returnKeyType="search" testID={`${testID}-test-search`} value={query} onChangeText={setQuery} autoFocus placeholder={searchLabel} placeholderTextColor={colors.textMuted}
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.textPrimary, paddingHorizontal: 10, paddingVertical: 8 }} />
          {results.length > 0 ? (
            <View style={{ backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.border, overflow: "hidden" }}>
              {results.map((result, idx) => (
                <Pressable accessibilityRole="button" key={result.test.name} testID={`${testID}-test-option-${idx}`} onPress={() => { onChange(result.test.name); setOpen(false) }}
                  style={{ padding: 10, borderBottomWidth: idx < results.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
                  <Text style={{ color: colors.textPrimary, fontWeight: "800" }}>{displayClinicalCode("labTest", result.test.name, language, { label: result.test.name })}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{result.test.unit || "-"}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}
