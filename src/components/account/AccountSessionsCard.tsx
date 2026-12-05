import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native"
import { Card } from "@/components/ui"
import { formatMessage } from "@/i18n/locale"
import { loadSessions, revokeSessions, type AccountSession } from "@/lib/account-security"
import { confirmAction } from "@/lib/notify"
import type { TranslationKey } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

const CLIENT_TEXT: Record<string, TranslationKey> = { WEB: "acctClientWeb", NATIVE: "acctClientNative", PWA: "acctClientPwa" }

/**
 * Signed-in devices (10.10, as on the web's Account page): every session of this account, and a way to end one, or
 * all but this one — a lost or shared phone is signed out from here.
 */
export function AccountSessionsCard({ t, language }: { t: (key: TranslationKey) => string; language: string }) {
  const [sessions, setSessions] = useState<AccountSession[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    loadSessions().then(setSessions, () => { setSessions([]); setFailed(true) })
  }, [])
  useEffect(load, [load])

  const when = (value: string) => new Intl.DateTimeFormat(language === "bg" ? "bg-BG" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  const deviceOf = (session: AccountSession) => session.deviceLabel || t("acctUnknownDevice")
  const others = (sessions ?? []).filter(session => !session.current)

  async function revoke(session?: AccountSession) {
    const ok = await confirmAction(
      session ? t("acctConfirmSessionTitle") : t("acctConfirmOthersTitle"),
      session ? formatMessage(t("acctConfirmSessionDescription"), { device: deviceOf(session) }) : t("acctConfirmOthersDescription"),
      { destructive: true, confirmLabel: t("acctConfirmRevoke"), cancelLabel: t("cancel") },
    )
    if (!ok) return
    setBusy(true)
    const done = await revokeSessions(session?.id)
    setBusy(false)
    if (!done) { setFailed(true); return }
    setFailed(false)
    setSessions(previous => (previous ?? []).filter(item => session ? item.id !== session.id : item.current))
  }

  return (
    <Card>
      <View style={{ padding: 16 }} testID="account-sessions">
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "800", marginBottom: 4 }}>{t("acctSessionsTitle")}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 12 }}>{t("acctSessionsDescription")}</Text>
        {failed ? <Text testID="account-sessions-failed" accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13, marginBottom: 10 }}>{t("acctSessionActionFailed")}</Text> : null}
        {sessions == null ? <ActivityIndicator color={colors.primary} /> : sessions.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 14 }}>{t("acctNoSessions")}</Text>
        ) : sessions.map(session => (
          <View key={session.id} testID={`account-session-${session.id}`} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "700" }}>
              {deviceOf(session)}{session.current ? <Text style={{ color: colors.success, fontSize: 13 }}>{`  · ${t("acctCurrentSession")}`}</Text> : null}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              {CLIENT_TEXT[session.clientType] ? t(CLIENT_TEXT[session.clientType]) : session.clientType} · {t("acctLastSeen")}: {when(session.lastSeenAt)} · {t("acctExpires")}: {when(session.expiresAt)}
            </Text>
            {session.current ? null : (
              <TouchableOpacity testID={`account-revoke-${session.id}`} accessibilityRole="button" disabled={busy} onPress={() => { void revoke(session) }}
                style={{ alignSelf: "flex-start", marginTop: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.danger }}>
                <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "800" }}>{t("acctRevokeSession")}</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        <TouchableOpacity testID="account-revoke-others" accessibilityRole="button" disabled={busy || others.length === 0} onPress={() => { void revoke() }}
          style={{ marginTop: 12, paddingVertical: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: colors.border, opacity: busy || others.length === 0 ? 0.5 : 1 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "800" }}>{formatMessage(t("acctRevokeOthers"), { count: others.length })}</Text>
        </TouchableOpacity>
      </View>
    </Card>
  )
}
