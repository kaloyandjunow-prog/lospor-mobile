import { useState } from "react"
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native"
import type { QuickLoginTabletView } from "@lospor/core/quick-login"
import { PinPad } from "@/components/auth/PinPad"
import { QuickLoginError, quickLoginErrorText } from "@/lib/quick-login"
import type { TranslationKey } from "@/lib/preferences-context"
import { colors, withAlpha } from "@/theme/colors"

/**
 * The login screen of a registered tablet (quick login, 2026-12-11): the names of the people who signed in here,
 * then a PIN pad for the one tapped. "Another user" goes to the ordinary password form. A refusal that only the
 * password can clear (locked, password due, no PIN) sends the person there with the reason shown.
 */
export function QuickLoginPanel({ view, language, t, onQuickLogin, onUsePassword }: {
  view: QuickLoginTabletView
  language: "bg" | "en"
  t: (key: TranslationKey) => string
  onQuickLogin: (userId: string, pin: string) => Promise<void>
  onUsePassword: (reason?: string) => void
}) {
  const [person, setPerson] = useState<{ id: string; name: string } | null>(null)
  const [pin, setPin] = useState("")
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(value: string) {
    if (!person || busy) return
    setBusy(true)
    setProblem(null)
    try {
      await onQuickLogin(person.id, value)
    } catch (error) {
      setPin("")
      const failure = error instanceof QuickLoginError ? error : new QuickLoginError("UNAVAILABLE")
      const text = quickLoginErrorText(failure, language)
      if (failure.failure === "LOCKED" || failure.failure === "PASSWORD_DUE" || failure.failure === "NO_PIN" || failure.failure === "NOT_ALLOWED") {
        onUsePassword(text)
        return
      }
      setProblem(text)
    } finally {
      setBusy(false)
    }
  }

  if (person) {
    return (
      <View testID="quick-login-pin" style={{ alignItems: "center" }}>
        <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "900", marginBottom: 18, textAlign: "center" }}>
          {t("quickLoginEnterPin").replace("{name}", person.name)}
        </Text>
        <PinPad
          length={view.pinLength}
          value={pin}
          onChange={value => { setPin(value); if (problem) setProblem(null) }}
          onComplete={value => { void submit(value) }}
          disabled={busy}
          deleteLabel={t("quickLoginDelete")}
        />
        <View style={{ minHeight: 44, justifyContent: "center", marginTop: 12 }}>
          {busy ? <ActivityIndicator color={colors.primary} /> : problem ? (
            <Text testID="quick-login-problem" accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 15, fontWeight: "700", textAlign: "center" }}>{problem}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          testID="quick-login-back"
          accessibilityRole="button"
          onPress={() => { setPerson(null); setPin(""); setProblem(null) }}
          style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 20 }}
        >
          <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "800" }}>{t("quickLoginBack")}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View testID="quick-login-people">
      <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: "900", textAlign: "center" }}>{t("quickLoginTitle")}</Text>
      {view.tabletName ? (
        <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: "center", marginTop: 4 }}>{view.tabletName}</Text>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 20 }}>
        {view.people.map(entry => (
          <TouchableOpacity
            key={entry.id}
            testID={`quick-login-person-${entry.id}`}
            accessibilityRole="button"
            accessibilityLabel={entry.name}
            onPress={() => { setPerson(entry); setPin(""); setProblem(null) }}
            style={{
              minWidth: 150, maxWidth: 260, flexGrow: 1, minHeight: 64, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12,
              justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: withAlpha(colors.primary, "55"),
            }}
          >
            <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 17, fontWeight: "800", textAlign: "center" }}>{entry.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        testID="quick-login-other"
        accessibilityRole="button"
        onPress={() => onUsePassword()}
        style={{ marginTop: 22, minHeight: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border }}
      >
        <Text style={{ color: colors.textSecondary, fontSize: 16, fontWeight: "800" }}>{t("quickLoginOtherUser")}</Text>
      </TouchableOpacity>
    </View>
  )
}
