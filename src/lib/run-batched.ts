import { unstable_batchedUpdates } from "react-native"

// react-native-web does NOT export `unstable_batchedUpdates` (it's undefined there),
// so calling it directly throws "is not a function" and aborts the whole case load
// on the PWA. React 18+ auto-batches async setState anyway, so the fallback simply
// runs the updates directly on web while preserving explicit batching on native.
export const runBatched: (fn: () => void) => void =
  typeof unstable_batchedUpdates === "function" ? (unstable_batchedUpdates as unknown as (fn: () => void) => void) : (fn) => fn()
