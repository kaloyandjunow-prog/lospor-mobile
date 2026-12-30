import { useCallback, useEffect, useState } from "react"
import { ScrollView, Text, View } from "react-native"
import { Stack } from "expo-router"
import { AppHeader } from "@/components/AppHeader"
import { Card, SectionHeader, SettingsRow } from "@/components/ui"
import { colors } from "@/theme/colors"
import { confirmAction, notify } from "@/lib/notify"
import { usePreferences } from "@/lib/preferences-context"
import {
  clearDroppedIntraopEvents,
  getDroppedIntraopEvents,
} from "@/lib/pending-intraop-events"
import type { DroppedEvent } from "@lospor/core/sync"
import { intraopRefusedEntry } from "@lospor/core/intraop-attention"
import { apiJson } from "@/lib/api"

/** What it was and why it was refused, in the words the timetable uses for the same thing. */
function entryText(item: DroppedEvent, language: "bg" | "en"): string {
  return intraopRefusedEntry({ eventId: String(item.event.id ?? ""), status: item.status, at: item.droppedAt, event: item.event }, language).text
}

function eventTime(ev: DroppedEvent["event"], locale: string): string {
  if (typeof ev.ts !== "string") return ""
  const d = new Date(ev.ts)
  return Number.isNaN(d.getTime()) ? String(ev.ts) : d.toLocaleString(locale)
}

export default function DroppedEventsScreen() {
  const { t, language } = usePreferences()
  const locale = language === "bg" ? "bg-BG" : "en-GB"
  const [dropped, setDropped] = useState<DroppedEvent[] | null>(null)

  const load = useCallback(() => {
    getDroppedIntraopEvents().then(setDropped).catch(() => setDropped([]))
  }, [])

  useEffect(() => { load() }, [load])

  // Which case each belongs to: its number, when it can be read.
  const [codes, setCodes] = useState<Record<string, string>>({})
  useEffect(() => {
    let active = true
    for (const caseId of new Set((dropped ?? []).map(item => item.caseId))) {
      apiJson<{ caseCode?: string | null }>(`/api/cases/${caseId}`)
        .then(found => { if (active && found.caseCode) setCodes(now => ({ ...now, [caseId]: found.caseCode! })) })
        .catch(() => {})
    }
    return () => { active = false }
  }, [dropped])

  function clearList() {
    void confirmAction(
      t("droppedEventsClearTitle"),
      t("droppedEventsClearMsg"),
      { destructive: true, confirmLabel: t("droppedEventsClear"), cancelLabel: t("cancel") },
    ).then(async (ok) => {
      if (!ok) return
      await clearDroppedIntraopEvents()
      notify(t("droppedEvents"), t("droppedEventsEmpty"))
      load()
    })
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader title={t("droppedEvents")} showNewCase={false} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        <SectionHeader title={t("droppedEvents")} />
        <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 12, lineHeight: 17 }}>
          {t("droppedEventsSubtitle")}
        </Text>

        {dropped !== null && dropped.length === 0 && (
          <Card>
            <Text style={{ color: colors.textMuted, fontSize: 13, padding: 16 }}>
              {t("droppedEventsEmpty")}
            </Text>
          </Card>
        )}

        {dropped !== null && dropped.length > 0 && (
          <>
            <Card>
              {dropped.map((item, i) => (
                <SettingsRow
                  key={`${item.caseId}-${String(item.event.id ?? i)}-${item.droppedAt}`}
                  label={entryText(item, language === "bg" ? "bg" : "en")}
                  subtitle={[codes[item.caseId], eventTime(item.event, locale)].filter(Boolean).join("  ·  ")}
                  last={i === dropped.length - 1}
                />
              ))}
            </Card>
            <Card>
              <SettingsRow
                label={t("droppedEventsClear")}
                danger
                last
                onPress={clearList}
              />
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  )
}
