import { expect, type APIRequestContext, type Page } from "@playwright/test"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

// Getting the PWA signed in, without spending login attempts to do it.
//
// The PWA authenticates with a same-origin HttpOnly cookie. The obvious approach
// — drive the login screen in every test — turned out to be the expensive one:
// sign-in is rate limited at 10 per email and 50 per IP address in 15 minutes,
// and a full web + PWA cycle was spending about a dozen. Iterating on a spec
// ended at a login page that would not move, which looks exactly like a broken
// login rather than the limiter doing its job.
//
// So tokens are minted once against the API, cached on disk until they expire,
// and injected only as an HttpOnly test cookie. Repeat runs cost nothing and no
// bearer credential enters JS-readable storage. The login *screen* is
// still covered — see the sign-in spec, which uses signInThroughTheScreen.

export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "E2e-Test-Pass!234"

export const API_BASE = (
  process.env.EXPO_PUBLIC_API_BASE ?? "http://localhost:3002"
).replace(/\/$/, "")

export const ACCOUNTS = {
  admin:    process.env.E2E_EMAIL          ?? "e2e@lospor.test",
  hodA:     process.env.E2E_HOD_A_EMAIL    ?? "hod-a-e2e@lospor.test",
  memberA:  process.env.E2E_MEMBER_A_EMAIL ?? "member-a-e2e@lospor.test",
  hodB:     process.env.E2E_HOD_B_EMAIL    ?? "hod-b-e2e@lospor.test",
  memberB:  process.env.E2E_MEMBER_B_EMAIL ?? "member-b-e2e@lospor.test",
} as const

export const INSTITUTION_A_NAME = "E2E Test Hospital"
export const INSTITUTION_B_NAME = "E2E Second Hospital"
export const NO_INSTITUTION_NAME = "Без институция"

const ACCOUNT_LOCALE_STORAGE_PREFIX = "lospor_ss_lospor_account_locale_v1."
const TOKEN_CACHE_DIR = join(__dirname, ".auth")

/**
 * A synthetic client address for token minting, different on every run.
 *
 * The per-IP limiter exists to stop credential stuffing from one source, and a
 * test suite hammering one address is indistinguishable from that. Rather than
 * weaken the limit, the suite stops sharing a bucket with it — and with the
 * next run. The browser cannot set this header, which is why the login-screen
 * spec still counts against the real address; one login is affordable.
 */
const RUN_ADDRESS = `10.99.${1 + Math.floor(Math.random() * 200)}.${1 + Math.floor(Math.random() * 200)}`

function cachePath(email: string): string {
  return join(TOKEN_CACHE_DIR, `${email.replace(/[^a-z0-9]+/gi, "-")}.token`)
}

/** Seconds until a JWT expires; 0 if it cannot be read. */
function secondsRemaining(token: string): number {
  try {
    const [, payload] = token.split(".")
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString("utf8")) as { exp?: number }
    if (typeof claims.exp !== "number") return 0
    return claims.exp - Math.floor(Date.now() / 1000)
  } catch {
    return 0
  }
}

/** Account subject carried by an API token; null for an invalid test token. */
function tokenSubject(token: string): string | null {
  try {
    const [, payload] = token.split(".")
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString("utf8")) as {
      sub?: unknown
      userId?: unknown
      id?: unknown
    }
    const subject = claims.sub ?? claims.userId ?? claims.id
    return typeof subject === "string" && subject ? subject : null
  } catch {
    return null
  }
}

/**
 * Whether the API still accepts `token`.
 *
 * An unexpired JWT is not a live session. The API tracks sessions server-side
 * and revokes them on purpose: approving an institution change revokes every
 * session that member held, because the token they were carrying names the
 * institution whose authority it granted. A cached token can therefore be
 * well-formed, hours from expiry, and dead — and reusing one makes the app
 * look signed out for no reason a spec can see. Costs one request and no login
 * attempt, which is the resource this cache exists to conserve.
 */
async function stillAccepted(request: APIRequestContext, token: string): Promise<boolean> {
  const response = await request.get(`${API_BASE}/v1/auth/session`, {
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null)
  return response?.status() === 200
}

/**
 * A bearer token for `email`, reused across runs while the API still honours it.
 *
 * Deliberately not cached in memory only: the point is that running the suite
 * twice in a row spends no login attempts at all. A cached token stays correct
 * across a reseed because the API resolves role and institution from the
 * database on every request — the token carries identity, not permissions. It
 * does not survive a deliberate revocation, so the cache is checked rather
 * than trusted.
 */
export async function tokenFor(request: APIRequestContext, email: string): Promise<string> {
  const file = cachePath(email)
  if (existsSync(file)) {
    const cached = readFileSync(file, "utf8").trim()
    // A minute of headroom so a token cannot expire mid-test.
    if (cached && secondsRemaining(cached) > 60 && await stillAccepted(request, cached)) {
      return cached
    }
  }

  const mint = async (): Promise<string> => {
    const response = await request.post(`${API_BASE}/v1/auth/token`, {
      headers: { "Content-Type": "application/json", "x-forwarded-for": RUN_ADDRESS },
      data: { email, password: E2E_PASSWORD },
    })
    expect(
      response.status(),
      `could not mint a token for ${email}: ${await response.text()}`,
    ).toBe(200)
    const minted = (await response.json()).access_token as string
    expect(minted, `no access_token returned for ${email}`).toBeTruthy()
    return minted
  }

  let token = await mint()
  // A token records when it was issued to the whole second; a change of
  // authority — an approved institution move, a password reset — stamps the
  // account's epoch to the millisecond. A token minted inside that same second
  // therefore reads as older than the epoch and is refused for the rest of it.
  // Mint again past the boundary rather than hand back a credential the API
  // will not accept, which otherwise surfaces as an app that looks signed out
  // immediately after signing in.
  if (!await stillAccepted(request, token)) {
    await new Promise(resolve => setTimeout(resolve, 1_100))
    token = await mint()
  }

  mkdirSync(TOKEN_CACHE_DIR, { recursive: true })
  writeFileSync(file, token, "utf8")
  return token
}

/**
 * Opens the app already signed in as `email`.
 *
 * The token goes in before any script runs, so the app boots authenticated
 * rather than flashing the login screen and navigating.
 */
export async function signInAs(
  page: Page,
  request: APIRequestContext,
  email: string,
  /** Leave the account's intraop layout as it is (a spec about the layout setting itself). */
  options: { keepLayout?: boolean } = {},
): Promise<void> {
  const token = await tokenFor(request, email)
  const layout = options.keepLayout ? {} : { intraopLayout: "classic" }
  const subject = tokenSubject(token)

  // The authenticated account locale is authoritative. Keep the established
  // English E2E fixtures deterministic across the 1.2.0 API rollout without
  // making a pre-rollout API response a test-suite blocker.
  await request.patch(`${API_BASE}/v1/user`, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    // The specs were written for the classic intraop layout; the newer one is the default since 10.16.
    data: { preferences: { ui: { locale: "en" }, ...layout } },
  }).catch(() => null)

  const pwaBase = process.env.PWA_E2E_BASE_URL ?? "http://localhost:3001"
  await page.context().addCookies([{
    name: "lospor_session",
    value: token,
    url: pwaBase,
    httpOnly: true,
    secure: pwaBase.startsWith("https://"),
    sameSite: "Lax",
  }])
  await page.addInitScript(
    (([localeKey, classic]) => {
      if (localeKey) window.localStorage.setItem(localeKey, "en")
      // Only on the first load: a spec that switches the layout keeps its own choice.
      if (classic && !window.localStorage.getItem("lospor_ss_lospor_intraop_layout")) window.localStorage.setItem("lospor_ss_lospor_intraop_layout", "classic")
    }),
    [subject ? `${ACCOUNT_LOCALE_STORAGE_PREFIX}${subject}` : "", !options.keepLayout] as const,
  )
  await page.goto("/")
  await expect(
    page.getByText("New case", { exact: true }),
    `installed an HttpOnly session for ${email} but the app did not consider it signed in`,
  ).toBeVisible()
}

async function attemptScreenSignIn(page: Page, email: string): Promise<void> {
  await page.goto("/")
  await page.getByText("EN · English", { exact: true }).click()
  await page.getByPlaceholder("you@hospital.org").fill(email)
  await page.locator("input[type=password]").fill(E2E_PASSWORD)
  await page.getByText("Sign in", { exact: true }).click()
  await expect(page.getByText("New case", { exact: true })).toBeVisible()
}

/**
 * The real login screen, for the one spec that is about the login screen.
 *
 * Reaching the dashboard is not the same as staying signed in: the dashboard
 * loads the case list with the new token, and a 401 there logs the clinician
 * straight back out. Carrying on against a signed-out app makes every later
 * step fail for a reason that has nothing to do with what is being tested.
 */
export async function signInThroughTheScreen(page: Page, email: string): Promise<void> {
  await attemptScreenSignIn(page, email)

  const emailField = page.getByPlaceholder("you@hospital.org")
  if (await emailField.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await attemptScreenSignIn(page, email)
  }
  await expect(
    emailField,
    `signed in as ${email} but the app returned to the sign-in screen`,
  ).toHaveCount(0)
}

/**
 * Declares which confirmations and notices a spec expects, accepts those, and
 * fails on anything else.
 *
 * React Native's Alert is a no-op on the web build, so these arrive as
 * window.confirm and window.alert — which Playwright dismisses by default,
 * silently answering "cancel" to every prompt. Accepting everything instead is
 * no better: it swallowed a "Session expired" alert for several runs while the
 * specs carried on against a signed-out app. Expected messages are accepted;
 * an unexpected one is recorded and dismissed, and `assertNoSurprises` fails
 * the test with what it said.
 */
export function expectDialogs(page: Page, expected: RegExp[]): { assertNoSurprises: () => void } {
  const surprises: string[] = []
  page.on("dialog", dialog => {
    const message = dialog.message()
    if (expected.some(pattern => pattern.test(message))) {
      void dialog.accept()
      return
    }
    surprises.push(message)
    // Dismissed rather than accepted: an unexpected confirmation must not be
    // answered "yes" on the way to failing the test.
    void dialog.dismiss()
  })
  return {
    assertNoSurprises() {
      expect(surprises, "the app showed a dialog the spec did not expect").toEqual([])
    },
  }
}

/** Answers every confirmation "cancel", to test the branch that declines. */
export function declineNextDialog(page: Page): { seen: () => string[] } {
  const messages: string[] = []
  page.on("dialog", dialog => {
    messages.push(dialog.message())
    void dialog.dismiss()
  })
  return { seen: () => messages }
}
