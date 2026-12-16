import { expect, test, type APIRequestContext } from "@playwright/test"
import { ACCOUNTS, API_BASE, signInAs, tokenFor } from "./session"

/**
 * Settings follow the account (10.13.0): a theme or intraop layout chosen on another device (here: straight through the
 * API, as the web app saves it) shows in the phone app, and a change made in the phone app reaches the account.
 */
async function savePreferences(request: APIRequestContext, preferences: Record<string, unknown>) {
  const token = await tokenFor(request, ACCOUNTS.memberA)
  const response = await request.patch(`${API_BASE}/v1/user`, {
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    data: { preferences },
  })
  expect(response.ok(), `preferences patch failed: ${response.status()}`).toBe(true)
}

async function accountPreferences(request: APIRequestContext): Promise<Record<string, unknown>> {
  const token = await tokenFor(request, ACCOUNTS.memberA)
  const response = await request.get(`${API_BASE}/v1/user`, { headers: { Authorization: `Bearer ${token}` } })
  return ((await response.json()) as { preferences?: Record<string, unknown> }).preferences ?? {}
}

test.afterEach(async ({ request }) => {
  await savePreferences(request, { theme: "dark", intraopLayout: "classic" })
})

test("a theme and intraop layout saved on another device show in the phone app, and a change here reaches the account", async ({ page, request }) => {
  await savePreferences(request, { theme: "light", intraopLayout: "calm" })
  await signInAs(page, request, ACCOUNTS.memberA, { keepLayout: true })

  await page.getByTestId("app-header-settings").click()
  await page.getByText("Appearance", { exact: true }).click()
  await expect(page.getByText("Light", { exact: true })).toBeVisible()
  await expect(page.getByText(/^New: what runs on top/)).toBeVisible()

  // Back to dark from the phone: the account has it.
  await page.getByText("Theme", { exact: true }).click()
  await expect(page.getByText("Dark", { exact: true })).toBeVisible()
  await expect.poll(async () => (await accountPreferences(request)).theme, { timeout: 10_000 }).toBe("dark")
})
