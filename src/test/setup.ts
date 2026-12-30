import React from "react"
import { vi } from "vitest"

// Expo's native logger reads the React Native global before any component
// test is evaluated. Vitest runs in plain Node, so provide the same stable
// development flag the Metro runtime supplies.
;(globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__ = true

function host(name: string) {
  return function Host({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) {
    return React.createElement(name, props, children)
  }
}

vi.mock("react-native", () => {
  return {
    ActivityIndicator: host("ActivityIndicator"),
    Image: Object.assign(host("Image"), { getSize: (_uri: string, ok: (w: number, h: number) => void) => ok(3000, 4000) }),
    KeyboardAvoidingView: host("KeyboardAvoidingView"),
    Modal: host("Modal"),
    Pressable: host("Pressable"),
    ScrollView: host("ScrollView"),
    Switch: host("Switch"),
    Text: host("Text"),
    TextInput: host("TextInput"),
    TouchableOpacity: host("TouchableOpacity"),
    View: host("View"),
    // Mutable so tests can flip OS to exercise web vs native dialog paths.
    Platform: { OS: "ios", select: (o: Record<string, unknown>) => o.ios ?? o.native ?? o.default },
    AppState: {
      addEventListener: vi.fn(() => ({ remove: vi.fn() })),
    },
    Alert: { alert: vi.fn() },
    Linking: { openURL: vi.fn(async () => {}) },
    Share: { share: vi.fn(async () => ({ action: "sharedAction" })) },
    useWindowDimensions: () => ({ width: 400, height: 800 }),
    // Minimal Animated/PanResponder so components using FeedbackPressable or
    // the VitalStepper slider render under the shim (no real animation).
    Animated: {
      View: host("Animated.View"),
      createAnimatedComponent: (c: unknown) => c,
      Value: class {
        constructor(public _v: number) {}
        setValue() {}
        stopAnimation() {}
        interpolate() { return this }
      },
      timing: () => ({ start: (cb?: () => void) => cb?.() }),
      spring: () => ({ start: (cb?: () => void) => cb?.() }),
      sequence: () => ({ start: (cb?: () => void) => cb?.() }),
      parallel: () => ({ start: (cb?: () => void) => cb?.() }),
    },
    Easing: { out: (f: unknown) => f, in: (f: unknown) => f, cubic: (x: number) => x, quad: (x: number) => x },
    PanResponder: { create: () => ({ panHandlers: {} }) },
  }
})

// The overflow cue uses SVG gradients at runtime. The component tests render
// host shims rather than native SVG, which also keeps Vitest from parsing the
// package's platform-specific entrypoint.
vi.mock("react-native-svg", () => ({
  default: host("Svg"),
  Defs: host("Defs"),
  LinearGradient: host("LinearGradient"),
  Rect: host("Rect"),
  Stop: host("Stop"),
}))

// expo-secure-store pulls in expo-modules-core, which references the RN
// __DEV__ global that isn't defined outside the RN runtime. Components under
// test only need PreferencesProvider's language persistence to no-op.
vi.mock("expo-secure-store", () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}))

vi.mock("expo-localization", () => ({
  // Keep the established component snapshots in English; locale-specific
  // behavior (including the Bulgarian fallback) is covered by focused tests.
  getLocales: vi.fn(() => [{ languageCode: "en", languageTag: "en-GB" }]),
}))

vi.mock("expo-haptics", () => ({
  impactAsync: vi.fn(async () => {}),
  selectionAsync: vi.fn(async () => {}),
  notificationAsync: vi.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}))

// expo-file-system pulls in expo-modules-core for the same reason as
// expo-secure-store above. Backed by a real in-memory map rather than a stub so
// the offline draft store can actually be exercised under test.
vi.mock("expo-file-system/legacy", () => {
  const files = new Map<string, string>()
  const dirs = new Set<string>()
  return {
    documentDirectory: "file:///documents/",
    getInfoAsync: vi.fn(async (uri: string) => ({ exists: files.has(uri) || dirs.has(uri), uri })),
    makeDirectoryAsync: vi.fn(async (uri: string) => { dirs.add(uri) }),
    writeAsStringAsync: vi.fn(async (uri: string, contents: string) => { files.set(uri, contents) }),
    readAsStringAsync: vi.fn(async (uri: string) => {
      const v = files.get(uri)
      if (v === undefined) throw new Error(`ENOENT: ${uri}`)
      return v
    }),
    deleteAsync: vi.fn(async (uri: string) => { files.delete(uri) }),
    readDirectoryAsync: vi.fn(async (dir: string) =>
      [...files.keys()].filter(k => k.startsWith(dir)).map(k => k.slice(dir.length))),
    downloadAsync: vi.fn(async () => ({ status: 200, uri: "file:///documents/x.pdf" })),
  }
})

// React 19 prints "react-test-renderer is deprecated" on every render (about 500 lines per run, which buried real
// messages in the CI log). Every component test renders through react-test-renderer and the shim above; moving the
// 83 test files to another renderer is its own task. Until then only this one known message is dropped; any other
// console.error still shows.
const consoleError = console.error.bind(console)
console.error = (...args: unknown[]) => {
  if (typeof args[0] === "string" && args[0].includes("react-test-renderer is deprecated")) return
  consoleError(...args)
}
