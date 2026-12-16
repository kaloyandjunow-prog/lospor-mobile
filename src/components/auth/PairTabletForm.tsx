import { useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import { formatQuickLoginPairingCode, normalizeQuickLoginPairingCode } from "@lospor/core/quick-login"
import { PrimaryButton, StyledInput } from "@/components/ui"
import { pairTablet } from "@/lib/quick-login"
import type { TranslationKey } from "@/lib/preferences-context"
import { colors, withAlpha } from "@/theme/colors"

/**
 * Register this device as one of the hospital's quick-login tablets (2026-12-11): the one-time code from Status,
 * typed once. Offered on the login screen only while the hospital has quick login switched on and this device is
 * not registered.
 */
export function PairTabletForm({ t, onPaired }: { t: (key: TranslationKey) => string; onPaired: (tabletName: string) => void }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const clean = normalizeQuickLoginPairingCode(code)

  async function submit() {
    if (!clean || busy) return
    setBusy(true)
    setFailed(false)
    try {
      onPaired(await pairTablet(clean))
      setCode("")
      setOpen(false)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <TouchableOpacity testID="quick-login-register-open" accessibilityRole="button" onPress={() => setOpen(true)}
        style={{ marginTop: 24, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: colors.textMuted, fontSize: 14, fontWeight: "700" }}>{t("quickLoginRegister")}</Text>
      </TouchableOpacity>
    )
  }
  return (
    <View testID="quick-login-register" style={{ marginTop: 24, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: withAlpha(colors.primary, "0F") }}>
      <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "800", marginBottom: 4 }}>{t("quickLoginRegister")}</Text>
      <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 12 }}>{t("quickLoginRegisterHint")}</Text>
      <StyledInput
        testID="quick-login-register-code"
        accessibilityLabel={t("quickLoginRegisterCode")}
        value={code}
        onChangeText={value => { setCode(value.toUpperCase()); setFailed(false) }}
        placeholder={formatQuickLoginPairingCode("ABCD2345")}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={12}
        onSubmitEditing={() => { void submit() }}
        returnKeyType="go"
      />
      {failed ? (
        <Text testID="quick-login-register-failed" accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 13, marginTop: 8 }}>{t("quickLoginRegisterFailed")}</Text>
      ) : null}
      <View style={{ height: 12 }} />
      <PrimaryButton label={t("quickLoginRegister")} onPress={() => { void submit() }} loading={busy} disabled={!clean} />
    </View>
  )
}
