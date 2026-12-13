/**
 * When the opening animation plays (10.15.3): once when the app or its link is opened, and again after signing out, over
 * the sign-in screen. Never after signing in.
 *
 * The flag lives outside React on purpose. The animation used to be React state in the root layout, so anything that
 * rebuilt the root replayed it: signing in did, because the screen was taken away while the account's language loaded
 * and the router then started over. A kiosk browser took that replay for the app shutting down and restarting.
 */
let played = false

/** Whether the opening animation is still to play in this page load. */
export function bootSplashPending(): boolean {
  return !played
}

export function markBootSplashPlayed(): void {
  played = true
}

/** Signing out (by hand, on an idle tablet, or when the session ends) plays it again; signing in never does. */
export function replaysBootSplash(previous: string, next: string): boolean {
  return previous === "authenticated" && next === "unauthenticated"
}

/** For tests only. */
export function resetBootSplashForTests(): void {
  played = false
}
