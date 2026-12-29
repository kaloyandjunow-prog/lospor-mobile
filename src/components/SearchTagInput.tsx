import { useCallback, useEffect, useRef, useState } from "react"
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { apiJson } from "@/lib/api"
import { searchOfflineVocabulary } from "@/lib/offline-vocabulary"
import { usePreferences } from "@/lib/preferences-context"
import { Chip } from "@/components/ui"
import { colors, withAlpha } from "@/theme/colors"
import {
  CLINICAL_SEARCH_MIN_LENGTH,
  parseClinicalSearchResults,
  type CanonicalSearchTag,
  type ClinicalSearchKind,
} from "@lospor/core/search"

/** `typed`: written by the clinician, not picked from a list (no code, and marked as typed on its pill). */
import { splitFreeText } from "@/lib/split-free-text"
export type TagItem = CanonicalSearchTag & { typed?: boolean }

type Props = {
  label: string
  value: TagItem[]
  onChange: (v: TagItem[]) => void
  endpoint: string
  kind: ClinicalSearchKind
  queryParam?: string
  extraParams?: Record<string, string>
  placeholder?: string
  maxItems?: number
  /** The entries are shown elsewhere (the comorbidities, by body system): not here a second time. */
  hideTags?: boolean
  onFocus?: () => void
  required?: boolean
  error?: string
  /**
   * Offer what was typed as the dropdown's last row, so an entry that is not
   * in the list can be added as written (10.6.0, current medications). Its
   * chip carries `typedMark`.
   */
  /** Results known without asking the server, shown above its own (10.18.0: allergens that are not medicines). */
  extraResults?: (query: string) => TagItem[]
  freeTextRow?: { label: (typed: string) => string; typedMark: string; isTyped: (item: TagItem) => boolean }
}

export function SearchTagInput({
  label,
  value,
  onChange,
  endpoint,
  kind,
  queryParam = "q",
  extraParams = {},
  placeholder,
  maxItems,
  hideTags = false,
  onFocus,
  required = false,
  error,
  extraResults,
  freeTextRow,
}: Props) {
  const { language, t } = usePreferences()
  const [query, setQuery] = useState("")
  const [found, setResults] = useState<TagItem[]>([])
  const [loading, setLoading] = useState(false)
  // Where the current results came from, so the field can say so.
  const [source, setSource] = useState<"live" | "offline" | "unavailable">("live")
  const [open, setOpen] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const minQueryLength = CLINICAL_SEARCH_MIN_LENGTH[kind]
  const known = query.trim().length >= minQueryLength ? extraResults?.(query.trim()) ?? [] : []
  const results = known.length ? [...known, ...found] : found

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const search = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const trimmed = q.trim()
    if (trimmed.length < minQueryLength) {
      setResults([])
      setLoading(false)
      return
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const mergedParams: Record<string, string> = {
          [queryParam]: trimmed,
          ...extraParams,
        }
        if (kind === "icd10") mergedParams.locale = language
        const params = new URLSearchParams(mergedParams)
        const data = await apiJson<unknown>(`${endpoint}?${params}`)
        setResults(parseClinicalSearchResults(kind, data, language))
        setSource("live")
      } catch {
        // Falling back rather than clearing: an empty dropdown is read as "no
        // such code", which is a different and much more misleading statement
        // than "the network is down".
        const offline = await searchOfflineVocabulary(kind, trimmed, language)
        if (offline) {
          setResults(offline.results)
          setSource("offline")
        } else {
          setResults([])
          setSource("unavailable")
        }
      } finally {
        setLoading(false)
      }
    }, 300)
  }, [endpoint, queryParam, extraParams, language, kind, minQueryLength])

  function handleChange(input: string) {
    let q = input
    // Where typing as written is allowed, a comma ends an entry: each part before it is its own pill (also for pasted text and for
    // virtual keyboards, where the comma arrives in the text). A decimal comma ("0,5 g") is not one.
    if (freeTextRow && q.includes(",")) {
      const parts = splitFreeText(q)
      if (parts.length > 1) {
        addManyTyped(parts.slice(0, -1))
        q = (parts[parts.length - 1] ?? "").replace(/^\s+/, "")
      }
    }
    setQuery(q)
    setOpen(true)
    search(q)
  }

  function addManyTyped(texts: string[]) {
    const known = new Set(value.map(item => item.code || item.label))
    const added: TagItem[] = []
    for (const text of texts) {
      const trimmed = text.trim()
      if (!trimmed || known.has(trimmed)) continue
      if (maxItems && value.length + added.length >= maxItems) break
      known.add(trimmed)
      added.push({ code: trimmed, label: trimmed, typed: true })
    }
    if (added.length > 0) onChange([...value, ...added])
  }

  function addItem(item: TagItem) {
    if (value.some((v) => (v.code || v.label) === (item.code || item.label))) return
    if (maxItems && value.length >= maxItems) return
    onChange([...value, item])
    setQuery("")
    setResults([])
    // The list closes with the choice made; typing opens it again.
    setOpen(false)
  }

  function addTyped() {
    const typed = query.trim()
    if (!typed) return
    addItem({ code: typed, label: typed, typed: true })
  }

  function submitFromKeyboard() {
    if (query.trim().length < minQueryLength) return
    const first = results.find(item => !value.some(v => (v.code || v.label) === (item.code || item.label)))
    if (first && (!loading || known.includes(first))) { addItem(first); return }
    if (freeTextRow) addTyped()
  }

  function closeSearch() {
    setOpen(false)
    setQuery("")
    setResults([])
    setLoading(false)
  }

  function removeItem(code: string) {
    onChange(value.filter((v) => (v.code || v.label) !== code))
  }

  const canAdd = !maxItems || value.length < maxItems
  const visibleResults = results.slice(0, 12)

  return (
    <View style={{ marginBottom: 16, zIndex: open ? 20 : 1 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 6 }}>
        {label}{required && <Text style={{ color: colors.danger }}> *</Text>}
      </Text>

      {value.length > 0 && !hideTags ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 8 }}>
          {value.map((item, idx) => (
            <Chip key={`${item.code || item.label}-${idx}`} label={freeTextRow?.isTyped(item) ? `${item.label} · ${freeTextRow.typedMark}` : item.label} onRemove={() => removeItem(item.code || item.label)} />
          ))}
        </View>
      ) : null}

      {canAdd ? (
        // The field and its results: the PWA places the whole box above the keyboard (centre-field.ts).
        <View {...({ dataSet: { searchField: "true" } } as object)}>
          <View
            style={{
              minHeight: 50,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: open ? withAlpha(colors.primary, "88") : colors.border,
              borderRadius: 14,
              borderCurve: "continuous",
              paddingHorizontal: 14,
            }}
          >
            <TextInput
              style={{ flex: 1, color: colors.textPrimary, fontSize: 16, paddingVertical: 12 }}
              placeholderTextColor={colors.textMuted}
              placeholder={value.length === 0 ? (placeholder ?? t("searchPlaceholderShort")) : t("addMore")}
              value={query}
              onFocus={() => { setOpen(true); onFocus?.() }}
              onChangeText={handleChange}
              autoCapitalize="none"
              returnKeyType="search"
              // Enter adds what the web's Enter adds: the first result when there is one, else the text as typed where the
              // hospital allows it. It used to do nothing, so a typed diagnosis could only be added with the row under the list.
              blurOnSubmit={false}
              onSubmitEditing={submitFromKeyboard}
            />
            {open || query.length > 0 ? (
              <TouchableOpacity accessibilityRole="button" onPress={closeSearch} style={{ paddingHorizontal: 4, paddingVertical: 6 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "900" }}>{t("done")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {open ? (
            <View
              style={{
                marginTop: 8,
                maxHeight: 280,
                backgroundColor: colors.surfaceRaised,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                borderCurve: "continuous",
                overflow: "hidden",
                boxShadow: "0 16px 34px rgba(0,0,0,0.30)",
              }}
            >
              {loading ? (
                <View style={{ alignItems: "center", paddingVertical: 22 }}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : null}

              {!loading && query.trim().length < minQueryLength ? (
                <View style={{ padding: 14 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: "800" }}>
                    {t("typeAtLeast2").replace("2", String(minQueryLength))}
                  </Text>
                </View>
              ) : null}

              {/* Say which copy answered. Without this an offline result set is
                  indistinguishable from a live one, and an empty one reads as
                  "this code does not exist" rather than "there is no network". */}
              {!loading && source !== "live" && query.trim().length >= minQueryLength ? (
                <View style={{
                  paddingHorizontal: 14, paddingVertical: 8,
                  backgroundColor: withAlpha(colors.warning, "1A"),
                  borderBottomWidth: 1, borderBottomColor: withAlpha(colors.warning, "40"),
                }}>
                  <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "800" }}>
                    {source === "offline" ? t("offlineVocabulary") : t("searchUnavailableOffline")}
                  </Text>
                </View>
              ) : null}

              {!loading && !freeTextRow && query.trim().length >= minQueryLength && visibleResults.length === 0 ? (
                <View style={{ padding: 14 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: "800" }}>{t("noResultsFor")} "{query}"</Text>
                </View>
              ) : null}

              {visibleResults.length > 0 ? (
                <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {visibleResults.map((item, idx) => {
                    const selected = value.some((v) => (v.code || v.label) === (item.code || item.label))
                    return (
                      <TouchableOpacity accessibilityRole="button"
                        key={`${item.code || item.label}-${idx}`}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 12,
                          borderBottomWidth: idx < visibleResults.length - 1 ? 1 : 0,
                          borderBottomColor: colors.border,
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          opacity: selected ? 0.4 : 1,
                        }}
                        onPress={() => !selected && addItem(item)}
                        disabled={selected}
                      >
                        <View style={{ flex: 1, marginRight: 12 }}>
                          <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "800" }}>{item.label}</Text>
                          {item.sub || (item.code && item.code !== item.label) ? (
                            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{item.sub ?? item.code}</Text>
                          ) : null}
                        </View>
                        {selected ? <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "900" }}>{t("addedLabel")}</Text> : null}
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              ) : null}

              {/* After the list, never instead of it: a drug from the list is
                  still the first thing offered. */}
              {!loading && freeTextRow && query.trim().length >= minQueryLength ? (
                <TouchableOpacity
                  testID="search-tag-typed-row"
                  accessibilityRole="button"
                  onPress={addTyped}
                  style={{ paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: visibleResults.length > 0 ? 1 : 0, borderTopColor: colors.border }}
                >
                  <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "800", fontStyle: "italic" }}>{freeTextRow.label(query.trim())}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
      {error ? <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{error}</Text> : null}
    </View>
  )
}
