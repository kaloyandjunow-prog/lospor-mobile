import { beforeEach, describe, expect, it } from "vitest"
import { bootSplashPending, markBootSplashPlayed, replaysBootSplash, resetBootSplashForTests } from "./boot-splash"

describe("the opening animation (10.15.3)", () => {
  beforeEach(() => resetBootSplashForTests())

  it("plays once per page load, however often the root is rebuilt", () => {
    expect(bootSplashPending()).toBe(true)
    markBootSplashPlayed()
    expect(bootSplashPending()).toBe(false)
  })

  it("plays again after signing out, never after signing in", () => {
    expect(replaysBootSplash("authenticated", "unauthenticated")).toBe(true)
    expect(replaysBootSplash("unauthenticated", "authenticated")).toBe(false)
    expect(replaysBootSplash("loading", "unauthenticated")).toBe(false)
    expect(replaysBootSplash("loading", "authenticated")).toBe(false)
  })
})
