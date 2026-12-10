import * as SecureStore from "expo-secure-store"
import {
  parseClinicalPreferencesPatch,
  type ClinicalPreferences,
  type ClinicalPreferencesPatch,
} from "@lospor/core/clinical-preferences"
import { THEME_KEY } from "@/lib/preferences-storage"
import { INTRAOP_LAYOUT_KEY, setIntraopLayout } from "@/lib/intraop-layout"
import { saveUiScale, UI_SCALE_KEY } from "@/lib/ui-scale"
import { REMINDERS_KEY, VITALS_INTERVAL_KEY } from "@/lib/use-case-reminders-keys"

/**
 * The display and reminder settings that follow the account (10.13.0): theme, text size, the intraop layout, case
 * reminders and the vitals reminder interval. The device keeps its own copy (so the right theme and size show at once,
 * and offline); when the server answers, the account's values replace it. A device's own earlier choice fills only what
 * the account has never stored.
 */
export type AccountDisplay = Pick<ClinicalPreferences, "theme" | "uiScale" | "intraopLayout" | "caseReminders" | "vitalsReminderMinutes">

const DISPLAY_KEYS = ["theme", "uiScale", "intraopLayout", "caseReminders", "vitalsReminderMinutes"] as const

type ThemeListener = (theme: AccountDisplay["theme"]) => void
const themeListeners = new Set<ThemeListener>()

/** The preferences provider follows the account's theme through this. */
export function onAccountTheme(listener: ThemeListener): () => void {
  themeListeners.add(listener)
  return () => { themeListeners.delete(listener) }
}

/** What this device has chosen so far, as a preferences patch: only the settings it has a stored value for. */
export async function readDeviceDisplay(): Promise<ClinicalPreferencesPatch> {
  const read = (key: string) => SecureStore.getItemAsync(key).catch(() => null)
  const [theme, uiScale, intraopLayout, reminders, minutes] = await Promise.all([
    read(THEME_KEY), read(UI_SCALE_KEY), read(INTRAOP_LAYOUT_KEY), read(REMINDERS_KEY), read(VITALS_INTERVAL_KEY),
  ])
  return parseClinicalPreferencesPatch({
    theme,
    uiScale: uiScale == null ? undefined : Number(uiScale),
    intraopLayout,
    caseReminders: reminders == null ? undefined : reminders === "on",
    vitalsReminderMinutes: minutes == null ? undefined : Number(minutes),
  })
}

/** Of the device's choices, only those the account has never stored. */
export function displayTheServerLacks(device: ClinicalPreferencesPatch, server: unknown): ClinicalPreferencesPatch {
  const stored = parseClinicalPreferencesPatch(server)
  const out: Record<string, unknown> = {}
  for (const key of DISPLAY_KEYS) {
    if (device[key] !== undefined && stored[key] === undefined) out[key] = device[key]
  }
  return out as ClinicalPreferencesPatch
}

/**
 * Puts the account's settings on this device: shown at once, and kept for the next start. Only what differs from the
 * device's copy is touched: a new text size resizes the window, and a resize while a screen loads redraws it.
 */
export async function applyAccountDisplay(settings: AccountDisplay): Promise<void> {
  const device = await readDeviceDisplay()
  const tasks: Promise<unknown>[] = []
  if (device.theme !== settings.theme) {
    for (const listener of themeListeners) listener(settings.theme)
    tasks.push(SecureStore.setItemAsync(THEME_KEY, settings.theme).catch(() => {}))
  }
  if ((device.uiScale ?? 100) !== settings.uiScale) tasks.push(saveUiScale(settings.uiScale))
  if ((device.intraopLayout ?? "classic") !== settings.intraopLayout) tasks.push(setIntraopLayout(settings.intraopLayout))
  if (device.caseReminders !== settings.caseReminders) {
    tasks.push(SecureStore.setItemAsync(REMINDERS_KEY, settings.caseReminders ? "on" : "off").catch(() => {}))
  }
  if (device.vitalsReminderMinutes !== settings.vitalsReminderMinutes) {
    tasks.push(SecureStore.setItemAsync(VITALS_INTERVAL_KEY, String(settings.vitalsReminderMinutes)).catch(() => {}))
  }
  await Promise.all(tasks)
}
