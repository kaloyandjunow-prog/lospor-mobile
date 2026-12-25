import { useEffect, useRef, useSyncExternalStore } from "react"
import { CASE_PRESENCE_HEARTBEAT_MS, type CasePresence } from "@lospor/core/case-presence"
import {
  CASE_ACTIVITY_GLOW_MS,
  CASE_ACTIVITY_POLL_MS,
  caseActivityChanged,
  caseActivityFresh,
  type CaseActivity,
  type CaseActivityAnswer,
  type CaseActivitySection,
} from "@lospor/core/case-activity"
import { AppState } from "react-native"
import { apiFetch } from "@/lib/api"
import { getDeviceId } from "@/lib/use-case-lock"

/**
 * One case's presence and editing cues (10.8.0 / 10.15.0), shared by every screen and component showing that
 * case: one heartbeat, one poll, however many banners, rails and timetables read it.
 *
 * The heartbeat says this screen has the case open and, while the hospital has editing cues on, where in the
 * case it is. While cues are on, the case is also asked every few seconds who entered and changed what; a
 * change another person made since the last answer glows for {@link CASE_ACTIVITY_GLOW_MS}.
 */

export type CaseActivitySnapshot = {
  presence: CasePresence | null
  activity: CaseActivity | null
  /** Entry ids, section keys ("preop:airway") and field keys ("preop.mallampati") glowing now, with who. */
  glow: { entries: Record<string, string>; sections: Record<string, string>; fields: Record<string, string> }
}

const EMPTY: CaseActivitySnapshot = { presence: null, activity: null, glow: { entries: {}, sections: {}, fields: {} } }

type Store = {
  snapshot: CaseActivitySnapshot
  listeners: Set<() => void>
  users: number
  sections: Map<symbol, CaseActivitySection>
  stop: () => void
  report: () => void
}

const stores = new Map<string, Store>()
/** Who wants to hear, per case, that another person just entered or changed something in the chart. */
/** Changes this long before the cues started are read again on their first answer (clocks differ; a read is harmless). */
const MISSED_AT_OPEN_MS = 30_000
const freshEntryListeners = new Map<string, Set<() => void>>()
/** Told the part ("preop", "postop") as soon as another person's changed field there is seen, per case. */
const freshFieldListeners = new Map<string, Set<(part: "preop" | "postop") => void>>()

function emit(store: Store, next: Partial<CaseActivitySnapshot>) {
  store.snapshot = { ...store.snapshot, ...next }
  for (const listener of store.listeners) listener()
}

function currentSection(store: Store): CaseActivitySection | null {
  // The screen opened last says where this device is.
  let last: CaseActivitySection | null = null
  for (const section of store.sections.values()) last = section
  return last
}

function start(caseId: string): Store {
  const store: Store = { snapshot: EMPTY, listeners: new Set(), users: 0, sections: new Map(), stop: () => {}, report: () => {} }
  let stopped = false
  const startedAt = Date.now()
  let deviceId = ""
  let heartbeat: ReturnType<typeof setInterval> | null = null
  let poller: ReturnType<typeof setInterval> | null = null
  const glowTimers = new Set<ReturnType<typeof setTimeout>>()

  const send = (method: "POST" | "DELETE") => apiFetch(`/api/cases/${caseId}/presence`, {
    method,
    body: JSON.stringify(method === "POST" ? { deviceId, section: currentSection(store) } : { deviceId }),
  })

  // One read at a time: two overlapping answers would both be compared with the same earlier snapshot, so every fresh
  // change would be announced twice and an older answer could overwrite a newer one.
  let reading = false
  const poll = async () => {
    if (reading || stopped) return
    reading = true
    try { await pollOnce() } finally { reading = false }
  }
  const pollOnce = async () => {
    if (stopped) return
    const previous = store.snapshot.activity
    const since = previous?.revision ? `?rev=${encodeURIComponent(previous.revision)}` : previous?.latestAt ? `?since=${encodeURIComponent(previous.latestAt)}` : ""
    try {
      const response = await apiFetch(`/api/cases/${caseId}/activity${since}`)
      if (!response.ok || stopped) return
      const answer = await response.json() as CaseActivityAnswer
      if (!answer.enabled) { setPolling(false); emit(store, { activity: null }); return }
      if ("unchanged" in answer) return
      const fresh = caseActivityFresh(previous, answer)
      const glow = {
        entries: { ...store.snapshot.glow.entries, ...fresh.entries },
        sections: { ...store.snapshot.glow.sections, ...fresh.sections },
        fields: { ...store.snapshot.glow.fields, ...fresh.fields },
      }
      emit(store, { activity: answer, glow })
      const keys = { entries: Object.keys(fresh.entries), sections: Object.keys(fresh.sections), fields: Object.keys(fresh.fields) }
      // The chart pulls on its own every few seconds; a colleague's entry should not wait for that, or its glow is over
      // before it is on the screen. The first answer glows nothing (what was there on opening is not news), but this
      // screen may have read the case a moment before another person's change: the chart and the forms read again.
      const heard = previous ? fresh : caseActivityFresh({ ...answer, latestAt: new Date(startedAt - MISSED_AT_OPEN_MS).toISOString() }, answer)
      // The reader's own changes from another device do not glow, but they are read all the same (10.18.0).
      const changed = caseActivityChanged(previous, answer)
      if (changed.entries || Object.keys(heard.entries).length > 0) for (const listener of freshEntryListeners.get(caseId) ?? []) listener()
      const parts = new Set([...changed.parts, ...Object.keys(heard.fields).map(key => key.slice(0, key.indexOf(".")))])
      for (const part of ["preop", "postop"] as const) if (parts.has(part)) for (const listener of freshFieldListeners.get(caseId) ?? []) listener(part)
      if (keys.entries.length + keys.sections.length + keys.fields.length === 0) return
      const timer = setTimeout(() => {
        glowTimers.delete(timer)
        const left = { entries: { ...store.snapshot.glow.entries }, sections: { ...store.snapshot.glow.sections }, fields: { ...store.snapshot.glow.fields } }
        for (const key of keys.entries) if (left.entries[key] === fresh.entries[key]) delete left.entries[key]
        for (const key of keys.sections) if (left.sections[key] === fresh.sections[key]) delete left.sections[key]
        for (const key of keys.fields) if (left.fields[key] === fresh.fields[key]) delete left.fields[key]
        emit(store, { glow: left })
      }, CASE_ACTIVITY_GLOW_MS)
      glowTimers.add(timer)
    } catch { /* offline: the last answer stays */ }
  }

  function setPolling(on: boolean) {
    if (on && !poller && !stopped) {
      void poll()
      poller = setInterval(() => { void poll() }, CASE_ACTIVITY_POLL_MS)
    } else if (!on && poller) {
      clearInterval(poller)
      poller = null
    }
  }

  // Asleep, or another app in front: not here for the others. The screen leaves at once and comes back on
  // waking. Asleep, a tablet slows or stops its timers, so the heartbeat alone would leave it listed, or blinking in
  // and out, for as long as it sleeps.
  const doc = typeof document !== "undefined" && typeof document.addEventListener === "function" ? document : null
  const isAway = () => doc ? doc.visibilityState === "hidden" : (AppState?.currentState ?? "active") !== "active"
  let away = isAway()
  const leave = () => { if (deviceId) void send("DELETE").catch(() => {}) }

  const report = async () => {
    if (stopped || away || !deviceId) return
    try {
      const response = await send("POST")
      if (!response.ok || stopped) return
      // Away while this report was on its way: it may have landed after the DELETE, so leave again.
      if (away) { leave(); return }
      const presence = await response.json() as CasePresence
      emit(store, { presence })
      setPolling(presence.activity === true)
    } catch { /* offline: the last answer stays until the next report */ }
  }
  store.report = () => { void report() }

  const beat = () => {
    if (heartbeat || stopped || away || !deviceId) return
    void report()
    heartbeat = setInterval(() => { void report() }, CASE_PRESENCE_HEARTBEAT_MS)
  }
  const rest = () => {
    if (heartbeat) clearInterval(heartbeat)
    heartbeat = null
    setPolling(false)
  }
  void getDeviceId().then(id => {
    if (stopped) return
    deviceId = id
    beat()
  })
  const onAwayChange = () => {
    const next = isAway()
    if (next === away || stopped) return
    away = next
    if (away) { rest(); leave() } else beat()
  }
  doc?.addEventListener("visibilitychange", onAwayChange)
  const appState = doc ? null : AppState?.addEventListener?.("change", onAwayChange)
  // On the web build (the PWA) closing the tab does not unmount the screen: leave then too.
  const win = typeof window !== "undefined" && typeof window.addEventListener === "function" ? window : null
  win?.addEventListener("pagehide", leave)

  store.stop = () => {
    stopped = true
    rest()
    for (const timer of glowTimers) clearTimeout(timer)
    win?.removeEventListener("pagehide", leave)
    doc?.removeEventListener("visibilitychange", onAwayChange)
    appState?.remove()
    leave()
  }
  return store
}

function acquire(caseId: string): Store {
  let store = stores.get(caseId)
  if (!store) {
    store = start(caseId)
    stores.set(caseId, store)
  }
  store.users += 1
  return store
}

function release(caseId: string, store: Store) {
  store.users -= 1
  if (store.users > 0) return
  // A screen replacing another of the same case mounts before the old one unmounts, so it is never stopped
  // between them; the last one out stops it.
  store.stop()
  if (stores.get(caseId) === store) stores.delete(caseId)
}

/** Presence and editing cues for a case; null case or `enabled` false reads nothing and reports nothing. */
export function useCaseActivityStore(caseId: string | null | undefined, enabled = true): CaseActivitySnapshot {
  const id = caseId && enabled ? caseId : null
  useEffect(() => {
    if (!id) return
    const store = acquire(id)
    return () => release(id, store)
  }, [id])
  return useSyncExternalStore(
    listener => {
      if (!id) return () => {}
      // Listen once the effect above has made the store, however long that takes: a store that is not there yet
      // is looked for again, so a screen that subscribed early never goes deaf.
      let detach: (() => void) | null = null
      const attach = () => {
        const store = stores.get(id)
        if (!store) return false
        store.listeners.add(listener)
        detach = () => { store.listeners.delete(listener) }
        listener()
        return true
      }
      const search = attach() ? null : setInterval(() => { if (attach() && search) clearInterval(search) }, 50)
      return () => {
        if (search) clearInterval(search)
        detach?.()
      }
    },
    () => (id ? stores.get(id)?.snapshot ?? EMPTY : EMPTY),
    () => EMPTY,
  )
}

/**
 * Says where in the case this screen is, while it is mounted and `section` is set. Reported at once, so the
 * others see the move without waiting for the next heartbeat.
 */
/** Calls `onFresh` as soon as the editing cues see another person's new or changed chart entry (10.15.0). */
export function useOnCaseActivityFreshEntries(caseId: string | null | undefined, onFresh: () => void) {
  const ref = useRef(onFresh)
  useEffect(() => { ref.current = onFresh }, [onFresh])
  useEffect(() => {
    if (!caseId) return
    const listener = () => ref.current()
    const set = freshEntryListeners.get(caseId) ?? new Set<() => void>()
    set.add(listener)
    freshEntryListeners.set(caseId, set)
    return () => {
      set.delete(listener)
      if (set.size === 0) freshEntryListeners.delete(caseId)
    }
  }, [caseId])
}

/** Hears of another person's changed preop or postop field in a case; returns the unsubscribe. */
export function onCaseActivityFreshFields(caseId: string, listener: (part: "preop" | "postop") => void): () => void {
  const set = freshFieldListeners.get(caseId) ?? new Set<(part: "preop" | "postop") => void>()
  set.add(listener)
  freshFieldListeners.set(caseId, set)
  return () => {
    set.delete(listener)
    if (set.size === 0) freshFieldListeners.delete(caseId)
  }
}

export function useReportCaseSection(caseId: string | null | undefined, section: CaseActivitySection | null) {
  useEffect(() => {
    if (!caseId || !section) return
    const store = acquire(caseId)
    const key = Symbol("section")
    store.sections.set(key, section)
    store.report()
    return () => {
      store.sections.delete(key)
      release(caseId, store)
    }
  }, [caseId, section])
}
