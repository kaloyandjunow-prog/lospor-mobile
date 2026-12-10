import { expect, test, type Page } from "@playwright/test"

/**
 * The phone's Back button (10.13.0): an open popup or submenu closes first; only then does Back leave the screen.
 * Back on a phone is the browser's history Back, which `page.goBack()` presses.
 */
const user = {
  id: "back-e2e-user",
  email: "clinician@hospital.example",
  name: "Dr E2E Clinician",
  firstName: "E2E",
  lastName: "Clinician",
  title: "Dr",
  role: "MEMBER",
  institution: { id: "e2e", name: "E2E Test Hospital", city: "Sofia" },
  preferences: { ui: { locale: "en" } },
}

async function signedIn(page: Page) {
  await page.route("**/v1/**", async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === "/v1/auth/session" && request.method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user }) })
      return
    }
    if (path === "/v1/user") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) })
      return
    }
    if (path === "/v1/capabilities") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ features: {} }) })
      return
    }
    if (path === "/v1/locale") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ locale: "en" }) })
      return
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" })
  })
  await page.goto("/")
  await expect(page.getByText("New case", { exact: true })).toBeVisible()
}

test("Back from a Settings category returns to the Settings menu, then to the dashboard", async ({ page }) => {
  await signedIn(page)
  await page.getByTestId("app-header-settings").click()
  await expect(page.getByText("Notifications", { exact: true })).toBeVisible()
  await page.getByText("Notifications", { exact: true }).click()
  await expect(page.getByText(/PWA reminders are foreground-only/)).toBeVisible()

  await page.goBack()
  await expect(page.getByText(/PWA reminders are foreground-only/)).toBeHidden()
  await expect(page.getByText("Notifications", { exact: true })).toBeVisible()
  expect(new URL(page.url()).pathname).toMatch(/\/settings$/) // the appliance serves the app under /app

  await page.goBack()
  await expect(page.getByText("New case", { exact: true })).toBeVisible()
})

test("Back closes a popup first, then the category, and its ✕ leaves no extra Back", async ({ page }) => {
  await signedIn(page)
  await page.getByTestId("app-header-settings").click()
  await page.getByText("Smart Functions", { exact: true }).click()
  await page.getByText("Favourite bolus drugs", { exact: true }).first().click()
  const pickerOpen = () => page.getByText("Favourite bolus drugs", { exact: true }).count()
  await expect.poll(pickerOpen).toBe(2)

  // Back closes the picker only.
  await page.goBack()
  await expect.poll(pickerOpen).toBe(1)
  await expect(page.getByText("Favourite bolus drugs", { exact: true })).toBeVisible()

  // Opened again and closed by its ✕: the next Back closes the category, not a ghost of the picker.
  await page.getByText("Favourite bolus drugs", { exact: true }).first().click()
  await expect.poll(pickerOpen).toBe(2)
  await page.getByText("✕", { exact: true }).last().click()
  await expect.poll(pickerOpen).toBe(1)
  await page.goBack()
  await expect(page.getByText("Notifications", { exact: true })).toBeVisible()
  expect(new URL(page.url()).pathname).toMatch(/\/settings$/) // the appliance serves the app under /app
})
