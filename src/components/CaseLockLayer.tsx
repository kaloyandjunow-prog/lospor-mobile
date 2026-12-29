import { WatchingOverlay } from "@/components/WatchingOverlay"

/** The watching overlay, when another device holds the case. Who else has it open is in the screen's header (AppHeader). */
export function CaseLockLayer({ isWatching, onTakeover }: { isWatching: boolean; onTakeover: () => Promise<void> }) {
  return isWatching ? <WatchingOverlay onTakeover={onTakeover} /> : null
}
