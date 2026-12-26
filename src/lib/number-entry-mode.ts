import * as SecureStore from "expo-secure-store"

/** How this device's user last entered a number: on the wheel or on the 123 keypad. The next field opens the same way. */
export type NumberEntryMode = "wheel" | "keypad"

export const NUMBER_ENTRY_KEY = "lospor_number_entry"

let mode: NumberEntryMode = "wheel"
let loading: Promise<void> | null = null

export const numberEntryMode = (): NumberEntryMode => mode

/** Reads the stored choice once; a choice made before it arrives stands. */
export function loadNumberEntryMode(): Promise<void> {
  loading ??= SecureStore.getItemAsync(NUMBER_ENTRY_KEY)
    .then(stored => { if (!chosen && (stored === "wheel" || stored === "keypad")) mode = stored })
    .catch(() => {})
  return loading
}

let chosen = false

export function rememberNumberEntryMode(next: NumberEntryMode): void {
  chosen = true
  mode = next
  void SecureStore.setItemAsync(NUMBER_ENTRY_KEY, next).catch(() => {})
}
