import { useCallback, useEffect, useState } from "react"
import { View, Platform, Text } from "react-native"
import { usePreferences } from "@/lib/preferences-context"
import { ensurePermission, presentNow, getStatus, type NotifStatus } from "@/lib/notifications"
import { VITALS_REMINDER_MINUTES } from "@lospor/core/clinical-preferences"
import { BooleanSwitch, Card, SettingsRow } from "@/components/ui"
import { colors } from "@/theme/colors"

const INTERVAL_CHOICES = VITALS_REMINDER_MINUTES

/** Split out of SettingsPreferencesView: vitals-reminder notifications own no state anything else in the settings screen reads. */
export function NotificationsCard() {
  // The account's reminders (10.13.0): the same on every device the clinician signs in on.
  const { t, tc, caseReminders: remindersOn, vitalsReminderMinutes: vitalsInterval, setCaseReminders, setVitalsReminderMinutes } = usePreferences()
  const [notifStatus,   setNotifStatus]        = useState<NotifStatus | null>(null)
  const [notifMsg,      setNotifMsg]           = useState<string | null>(null)

  function refreshNotifStatus() { getStatus().then(setNotifStatus).catch(() => {}) }

  const loadAutomation = useCallback(() => {
    refreshNotifStatus()
  }, [])

  useEffect(() => {
    loadAutomation()
  }, [loadAutomation])

  async function setRemindersOn(v: boolean) {
    setNotifMsg(null)
    if (v) {
      const status = await getStatus()
      setNotifStatus(status)
      if (!status.supported) {
        setNotifMsg(t("notificationsUnavailable"))
        return
      }
      const ok = await ensurePermission()
      refreshNotifStatus()
      if (!ok) {
        setNotifMsg(t("notificationPermissionTryAgain"))
        return
      }
    }
    void setCaseReminders(v)
  }
  function cycleVitalsInterval() {
    const idx = INTERVAL_CHOICES.indexOf(vitalsInterval)
    void setVitalsReminderMinutes(INTERVAL_CHOICES[(idx + 1) % INTERVAL_CHOICES.length]!)
  }
  async function sendTestNotification() {
    setNotifMsg(null)
    const status = await getStatus()
    setNotifStatus(status)
    if (!status.supported) {
      setNotifMsg(t("notificationsUnavailable"))
      return
    }
    const ok = await ensurePermission()
    refreshNotifStatus()
    if (!ok) {
      setNotifMsg(t("notificationPermissionSettings"))
      return
    }
    await presentNow("LOSPOR", t("testNotificationBody"))
    setNotifMsg(t("notificationSent"))
  }

  return (
    <>
      <Card>
        <SettingsRow
          label={t("caseReminders")}
          onPress={() => void setRemindersOn(!remindersOn)}
          subtitle={
            (Platform.OS === "web"
              ? `${t("remindVitalsActiveCasePwa")}. ${t("pwaReminderLimitation")}`
              : t("remindVitalsActiveCase")) +
            (notifStatus
              ? !notifStatus.supported
                ? t("notificationStatusUnavailable")
                : notifStatus.permission === "granted" ? t("notificationStatusAllowed")
                : notifStatus.permission === "denied"  ? t("notificationStatusBlocked")
                : t("notificationStatusNotAsked")
              : "")
          }
          rightElement={
            <BooleanSwitch
              value={remindersOn}
              accessibilityLabel={t("caseReminders")}
              onValueChange={setRemindersOn}
              trackColor={{ false: colors.border, true: colors.primarySoft }}
              thumbColor={remindersOn ? colors.primary : colors.textMuted}
            />
          }
        />
        {notifMsg && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }}>{notifMsg}</Text>
          </View>
        )}
        {remindersOn && (
          <SettingsRow
            label={t("vitalsReminderInterval")}
            subtitle={t("tapToChangeReminder")}
            onPress={cycleVitalsInterval}
            rightElement={
              <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 15 }}>
                {vitalsInterval} {tc("minutesShort")}
              </Text>
            }
          />
        )}
        <SettingsRow
          label={t("sendTestNotification")}
          subtitle={t("checkNotificationsAllowed")}
          last
          onPress={sendTestNotification}
        />
      </Card>
    </>
  )
}
