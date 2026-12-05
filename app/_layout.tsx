import "../global.css"
import { Slot, useRouter, useSegments } from "expo-router"
import { useEffect, useState } from "react"
import { Platform, Text, TextInput } from "react-native"
import { installFieldCentring } from "@/lib/centre-field"
import { initClockZone } from "@/lib/clock-zone"
import { useFonts } from "expo-font"
import {
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_700Bold,
  Roboto_900Black,
} from "@expo-google-fonts/roboto"
import { AuthProvider, useAuth } from "@/lib/auth-context"
import { useQueuedSaveFlusher } from "@/lib/use-queued-save-flusher"
import { PreferencesProvider, usePreferences } from "@/lib/preferences-context"
import { configureForeground } from "@/lib/notifications"
import { BootAnimation } from "@/components/BootAnimation"
import { ActionSheetHost } from "@/components/ActionSheetHost"
import { allowsContextMenu } from "@/lib/context-menu"

const appFontFamily = "Roboto_400Regular"
let defaultFontApplied = false

function applyDefaultFont() {
  if (defaultFontApplied) return
  defaultFontApplied = true

  try {
    const text = Text as unknown as { defaultProps?: { style?: unknown } }
    const input = TextInput as unknown as { defaultProps?: { style?: unknown } }

    text.defaultProps = text.defaultProps ?? {}
    text.defaultProps.style = [{ fontFamily: appFontFamily }, text.defaultProps.style]

    input.defaultProps = input.defaultProps ?? {}
    input.defaultProps.style = [{ fontFamily: appFontFamily }, input.defaultProps.style]
  } catch {
    // Some React Native runtimes lock host components; loading still keeps Roboto available.
  }
}

function Guard() {
  const { state } = useAuth()
  const { localeReady, t } = usePreferences()
  const segments = useSegments()
  const router = useRouter()
  useQueuedSaveFlusher(state === "authenticated")

  useEffect(() => {
    if (localeReady) configureForeground(t("caseReminders"))
  }, [localeReady, t])

  // 10.8.0: no browser menu on a right click or a long press, except on the
  // sign-in screens, where a password manager or paste may be needed.
  const inAuthScreens = segments[0] === "(auth)"
  useEffect(() => {
    if (Platform.OS !== "web" || inAuthScreens || typeof document === "undefined") return
    // Except inside a field that takes text: that is how an ИЗ № or ЕГН is pasted.
    const block = (event: Event) => { if (!allowsContextMenu(event.target)) event.preventDefault() }
    document.addEventListener("contextmenu", block)
    return () => document.removeEventListener("contextmenu", block)
  }, [inAuthScreens])

  // 10.9.0: the deployment's clinical time zone, read once at start: a new case is started in the hospital's zone.
  useEffect(() => { void initClockZone() }, [])

  // 10.9.0: the field being typed in goes to the middle of what is visible above the keyboard (the PWA).
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return
    return installFieldCentring()
  }, [])

  useEffect(() => {
    if (state === "loading") return
    const inAuth = segments[0] === "(auth)"
    if (state === "unauthenticated" && !inAuth) {
      router.replace("/(auth)/login")
    } else if (state === "authenticated" && inAuth) {
      router.replace("/(app)/")
    }
  }, [router, state, segments])

  // Do not paint a login or application screen using a provisional locale.
  // A fresh unauthenticated launch first reads the appliance default; an
  // authenticated launch first reads the account preference.
  return localeReady ? <Slot /> : null
}

function LocalizedBootAnimation({ onComplete }: { onComplete: () => void }) {
  const { localeReady, t } = usePreferences()
  return localeReady ? <BootAnimation subtitle={t("appTagline")} onComplete={onComplete} /> : null
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_700Bold,
    Roboto_900Black,
  })
  // Root layout mounts once per cold launch, so warm resumes do not replay it.
  const [bootDone, setBootDone] = useState(false)

  if (!fontsLoaded) return null

  applyDefaultFont()

  return (
    <AuthProvider>
      <PreferencesProvider>
        {!bootDone ? (
          <LocalizedBootAnimation onComplete={() => setBootDone(true)} />
        ) : (
          <>
            <Guard />
            <ActionSheetHost />
          </>
        )}
      </PreferencesProvider>
    </AuthProvider>
  )
}
