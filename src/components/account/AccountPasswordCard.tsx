import { useState } from "react"
import { Text, View } from "react-native"
import { Card, Field, PrimaryButton, StyledInput } from "@/components/ui"
import { changePassword, passwordChangeProblem, type PasswordChangeProblem } from "@/lib/account-security"
import { apiFetch } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import type { TranslationKey } from "@/lib/preferences-context"
import { colors } from "@/theme/colors"

const PROBLEM_TEXT: Record<PasswordChangeProblem, TranslationKey> = {
  too_short: "passwordTooShort",
  missing_uppercase: "passwordUppercase",
  missing_number: "passwordNumber",
  missing_special: "passwordSpecial",
  MISMATCH: "acctPasswordMismatch",
  CURRENT_INCORRECT: "acctCurrentPasswordIncorrect",
  REUSE_OR_CONFLICT: "acctPasswordReuse",
  FAILED: "acctPasswordChangeFailed",
}

/**
 * Change password (10.10, as on the web's Account page). The server ends every session of the account when it
 * changes, this one too, so a change signs this device out and the login screen asks for the new password.
 */
export function AccountPasswordCard({ t }: { t: (key: TranslationKey) => string }) {
  const { logout } = useAuth()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [problem, setProblem] = useState<PasswordChangeProblem | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit() {
    if (saving) return
    const local = !current ? "CURRENT_INCORRECT" : passwordChangeProblem(next, confirm)
    setProblem(local)
    if (local) return
    setSaving(true)
    const refused = await changePassword(current, next)
    setSaving(false)
    setProblem(refused)
    if (refused) return
    setCurrent(""); setNext(""); setConfirm("")
    // The session is already ended on the server. If sign-out cannot be confirmed, the next request is refused and
    // the app signs out by itself.
    await logout().catch(() => apiFetch("/api/user").catch(() => undefined))
  }

  return (
    <Card>
      <View style={{ padding: 16 }} testID="account-password">
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "800", marginBottom: 4 }}>{t("acctPasswordTitle")}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 14 }}>{t("acctPasswordDescription")}</Text>
        <Field label={t("acctCurrentPassword")}>
          <StyledInput testID="account-current-password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" autoCapitalize="none" />
        </Field>
        <Field label={t("acctNewPassword")}>
          <StyledInput testID="account-new-password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
        </Field>
        <Field label={t("acctConfirmPassword")}>
          <StyledInput testID="account-confirm-password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
        </Field>
        <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 16, marginBottom: 12 }}>{t("acctPasswordConsequence")}</Text>
        {problem ? (
          <Text testID="account-password-problem" accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 13, lineHeight: 18, marginBottom: 12 }}>
            {t(PROBLEM_TEXT[problem])}
          </Text>
        ) : null}
        <PrimaryButton label={t("acctChangePassword")} onPress={() => { void submit() }} loading={saving} />
      </View>
    </Card>
  )
}
