import { useEffect, useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import {
  QUICK_LOGIN_PIN_LENGTHS,
  quickLoginPinProblem,
  quickLoginPinProblemText,
  type QuickLoginPinProblem,
} from "@lospor/core/quick-login"
import { Card, Field, PrimaryButton, StyledInput } from "@/components/ui"
import { ApiError } from "@/lib/api"
import {
  deletePin,
  fetchPinState,
  fetchTabletView,
  forgetTablet,
  getTabletSecret,
  savePin,
  type QuickLoginPinState,
} from "@/lib/quick-login"
import type { TranslationKey } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

/**
 * The quick-login PIN on the Account page (2026-12-11). Shown only while the hospital has quick login switched on
 * and the account may use it. Setting or changing the PIN asks for the password; on a registered tablet it also
 * names the tablet and can forget it on this device.
 */
export function AccountPinCard({ t, language }: { t: (key: TranslationKey) => string; language: "bg" | "en" }) {
  const [state, setState] = useState<QuickLoginPinState | null>(null)
  const [tabletName, setTabletName] = useState<string | null>(null)
  const [pin, setPin] = useState("")
  const [repeat, setRepeat] = useState("")
  const [password, setPassword] = useState("")
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    void fetchPinState().then(next => { if (live) setState(next) })
    void getTabletSecret().then(secret => secret ? fetchTabletView() : null).then(view => {
      if (live) setTabletName(view?.available ? view.tabletName : null)
    })
    return () => { live = false }
  }, [])

  if (!state?.available) return null
  const length = (QUICK_LOGIN_PIN_LENGTHS as readonly number[]).includes(state.pinLength) ? state.pinLength : 4
  const digitsOnly = (value: string) => value.replace(/\D/g, "").slice(0, length)

  async function save() {
    if (saving) return
    const local: QuickLoginPinProblem | null = quickLoginPinProblem(pin, length)
    if (local) { setMessage({ text: quickLoginPinProblemText(local, length, language), ok: false }); return }
    if (pin !== repeat) { setMessage({ text: t("pinMismatch"), ok: false }); return }
    if (!password) { setMessage({ text: t("pinPasswordWrong"), ok: false }); return }
    setSaving(true)
    try {
      setState(await savePin(pin, password))
      setPin(""); setRepeat(""); setPassword("")
      setMessage({ text: t("pinSaved"), ok: true })
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined
      setMessage({
        text: code === "PASSWORD_INCORRECT" ? t("pinPasswordWrong")
          : code === "LENGTH" || code === "DIGITS" || code === "SAME_DIGIT" || code === "SEQUENCE" ? quickLoginPinProblemText(code, length, language)
          : t("pinFailed"),
        ok: false,
      })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    const next = await deletePin().catch(() => null)
    if (next) { setState(next); setMessage({ text: t("pinRemoved"), ok: true }) }
  }

  return (
    <Card>
      <View style={{ padding: 16 }} testID="account-pin">
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "800", marginBottom: 4 }}>{t("pinTitle")}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 8 }}>{t("pinDescriptionShort")}</Text>
        <Text testID="account-pin-state" style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "700", marginBottom: 14 }}>
          {state.hasPin ? t("pinStateSet") : t("pinStateNone")}
        </Text>
        <Field label={t("pinNew").replace("{n}", String(length))}>
          <StyledInput testID="account-pin-new" value={pin} onChangeText={value => setPin(digitsOnly(value))} secureTextEntry keyboardType="number-pad" maxLength={length} autoComplete="off" />
        </Field>
        <Field label={t("pinRepeat")}>
          <StyledInput testID="account-pin-repeat" value={repeat} onChangeText={value => setRepeat(digitsOnly(value))} secureTextEntry keyboardType="number-pad" maxLength={length} autoComplete="off" />
        </Field>
        <Field label={t("pinPassword")}>
          <StyledInput testID="account-pin-password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" autoCapitalize="none" />
        </Field>
        {message ? (
          <Text testID="account-pin-message" accessibilityLiveRegion="polite" style={{ color: message.ok ? colors.success : colors.danger, fontSize: 13, lineHeight: 18, marginBottom: 12 }}>
            {message.text}
          </Text>
        ) : null}
        <PrimaryButton label={t("pinSave")} onPress={() => { void save() }} loading={saving} />
        {state.hasPin ? (
          <TouchableOpacity testID="account-pin-remove" accessibilityRole="button" onPress={() => { void remove() }} style={{ minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: 8 }}>
            <Text style={{ color: colors.danger, fontSize: 14, fontWeight: "800" }}>{t("pinRemove")}</Text>
          </TouchableOpacity>
        ) : null}
        {tabletName ? (
          <View testID="account-this-tablet" style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "800" }}>{t("thisTablet")}: {tabletName}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 4 }}>{t("thisTabletForgetHint")}</Text>
            <TouchableOpacity testID="account-forget-tablet" accessibilityRole="button" onPress={() => { void forgetTablet().then(() => setTabletName(null)) }} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "800" }}>{t("thisTabletForget")}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </Card>
  )
}
