import * as FileSystem from "expo-file-system/legacy"
import * as SecureStore from "expo-secure-store"
import { Platform } from "react-native"
import {
  DROPPED_EVENT_MUTATIONS_KEY,
  DROPPED_EVENTS_KEY,
  EVENT_MUTATION_INDEX_KEY,
  OUTBOX_INDEX_KEY,
  PENDING_EVENTS_INDEX_KEY,
  eventMutationKey,
  legacyOutboxPatchKey,
  outboxPatchKey,
  pendingEventsKey,
  type CaseSection,
  type KVAdapter,
} from "@lospor/core/sync"

const DIR = `${FileSystem.documentDirectory}clinical-sync/`
const SUFFIX = ".json"
const WEB_PREFIX = "lospor_clinical_sync:"
const OWNER_PREFIX = "lospor_clinical_account:"

// Queued clinical data is usable only after AuthProvider has selected the
// account that owns it. Data queued before account scoping existed (10.2.0)
// has no owner: the first account to sign in afterwards takes it over, so an
// edit made offline just before the update is still sent.
let activeOwnerId: string | null = null
let adoption: Promise<void> = Promise.resolve()

export function setClinicalSyncOwner(ownerId: string | null): void {
  activeOwnerId = ownerId
  if (ownerId) adoption = adoptUnscopedClinicalData(ownerId).catch(() => {})
}

/** Waits for the hand-over of unowned queued data to the signed-in account. */
export function clinicalSyncOwnerReady(): Promise<void> {
  return adoption
}

function scopedKeyFor(owner: string | null, key: string): string | null {
  return owner ? `${OWNER_PREFIX}${encodeURIComponent(owner)}:${key}` : null
}

/**
 * The account an operation belongs to, settled once the hand-over of unowned data has finished.
 *
 * Every operation waits for that hand-over before it picks its storage key. If the signed-in account changed while
 * it waited (A signed out and B signed in), the key picked afterwards would be B's, and a queued write made by A
 * would be stored as B's work and later sent as B's. An operation that began under one account is therefore
 * abandoned when the account is no longer that one. One that began with no account selected (the app starting up)
 * takes whichever account is selected by the time the hand-over is done, as it always did.
 */
async function settledOwner(): Promise<{ owner: string | null; changed: boolean }> {
  const started = activeOwnerId
  await adoption
  const owner = activeOwnerId
  return { owner, changed: started !== null && owner !== started }
}

let ensureDirPromise: Promise<void> | null = null
let migrationPromise: Promise<void> | null = null

function pathFor(key: string): string {
  return `${DIR}${encodeURIComponent(key)}${SUFFIX}`
}

type BrowserStorage = {
  length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function browserStorage(): BrowserStorage | null {
  return (globalThis as typeof globalThis & { localStorage?: BrowserStorage }).localStorage ?? null
}

function keyFromFile(name: string): string | null {
  if (!name.endsWith(SUFFIX)) return null
  try {
    return decodeURIComponent(name.slice(0, -SUFFIX.length))
  } catch {
    return null
  }
}

function ensureDir(): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve()
  if (!ensureDirPromise) {
    ensureDirPromise = (async () => {
      const info = await FileSystem.getInfoAsync(DIR)
      if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true })
    })().catch((error) => {
      ensureDirPromise = null
      throw error
    })
  }
  return ensureDirPromise
}

async function readFile(key: string): Promise<string | null> {
  if (Platform.OS === "web") return browserStorage()?.getItem(`${WEB_PREFIX}${key}`) ?? null
  try {
    const path = pathFor(key)
    const info = await FileSystem.getInfoAsync(path)
    return info.exists ? await FileSystem.readAsStringAsync(path) : null
  } catch {
    return null
  }
}

async function writeFile(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    const storage = browserStorage()
    if (!storage) throw new Error("Browser storage is unavailable")
    storage.setItem(`${WEB_PREFIX}${key}`, value)
    return
  }
  await ensureDir()
  await FileSystem.writeAsStringAsync(pathFor(key), value)
}

async function deleteFile(key: string): Promise<void> {
  if (Platform.OS === "web") {
    browserStorage()?.removeItem(`${WEB_PREFIX}${key}`)
    return
  }
  await FileSystem.deleteAsync(pathFor(key), { idempotent: true }).catch(() => {})
}

async function migrateValue(key: string): Promise<string | null> {
  const fileValue = await readFile(key)
  if (fileValue !== null) {
    await SecureStore.deleteItemAsync(key).catch(() => {})
    return fileValue
  }
  const legacyValue = await SecureStore.getItemAsync(key).catch(() => null)
  if (legacyValue === null) return null
  await writeFile(key, legacyValue)
  await SecureStore.deleteItemAsync(key).catch(() => {})
  return legacyValue
}

function stringArray(raw: string | null): string[] {
  if (!raw) return []
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
  } catch {
    return []
  }
}

type OutboxIndexEntry = { caseId: string; section: CaseSection }

function outboxEntries(raw: string | null): OutboxIndexEntry[] {
  if (!raw) return []
  try {
    const value = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((item): item is OutboxIndexEntry =>
      item
      && typeof item === "object"
      && typeof item.caseId === "string"
      && ["preop", "intraop", "postop"].includes(item.section),
    )
  } catch {
    return []
  }
}

async function migrateLegacyClinicalData(): Promise<void> {
  const secureOutboxIndex = await SecureStore.getItemAsync(OUTBOX_INDEX_KEY).catch(() => null)
  const fileOutboxIndex = await readFile(OUTBOX_INDEX_KEY)
  const entries = [...outboxEntries(secureOutboxIndex), ...outboxEntries(fileOutboxIndex)]
  const uniqueEntries = [...new Map(entries.map(entry => [`${entry.caseId}:${entry.section}`, entry])).values()]
  for (const entry of uniqueEntries) {
    await migrateValue(outboxPatchKey(entry.caseId, entry.section))
    await migrateValue(legacyOutboxPatchKey(entry.caseId, entry.section))
  }
  if (uniqueEntries.length > 0) await writeFile(OUTBOX_INDEX_KEY, JSON.stringify(uniqueEntries))
  await SecureStore.deleteItemAsync(OUTBOX_INDEX_KEY).catch(() => {})

  const securePendingIndex = await SecureStore.getItemAsync(PENDING_EVENTS_INDEX_KEY).catch(() => null)
  const pendingIds = [...new Set([
    ...stringArray(securePendingIndex),
    ...stringArray(await readFile(PENDING_EVENTS_INDEX_KEY)),
  ])]
  for (const caseId of pendingIds) await migrateValue(pendingEventsKey(caseId))
  if (pendingIds.length > 0) await writeFile(PENDING_EVENTS_INDEX_KEY, JSON.stringify(pendingIds))
  await SecureStore.deleteItemAsync(PENDING_EVENTS_INDEX_KEY).catch(() => {})

  const secureMutationIndex = await SecureStore.getItemAsync(EVENT_MUTATION_INDEX_KEY).catch(() => null)
  const mutationIds = [...new Set([
    ...stringArray(secureMutationIndex),
    ...stringArray(await readFile(EVENT_MUTATION_INDEX_KEY)),
  ])]
  for (const caseId of mutationIds) await migrateValue(eventMutationKey(caseId))
  if (mutationIds.length > 0) await writeFile(EVENT_MUTATION_INDEX_KEY, JSON.stringify(mutationIds))
  await SecureStore.deleteItemAsync(EVENT_MUTATION_INDEX_KEY).catch(() => {})

  await Promise.all([
    migrateValue(DROPPED_EVENTS_KEY),
    migrateValue(DROPPED_EVENT_MUTATIONS_KEY),
  ])
}

function ensureMigrated(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = migrateLegacyClinicalData().catch((error) => {
      migrationPromise = null
      throw error
    })
  }
  return migrationPromise
}

/**
 * True once the one-time migration has drained SecureStore into the file store.
 *
 * Every key kind this adapter stores — outbox patches, pending events, event
 * mutations, the dropped-event journals — is reachable from an index that
 * `migrateLegacyClinicalData` walks, so once it has completed there is nothing
 * left in SecureStore to find. Consulting SecureStore after that point costs an
 * Android Keystore round trip on every cache miss and every write, for a lookup
 * that can only ever return null.
 *
 * If the migration fails, this stays false and the SecureStore fallback is kept
 * — a slow read beats a lost queued edit.
 */
let migrationSucceeded = false

async function migrationComplete(): Promise<boolean> {
  if (migrationSucceeded) return true
  try {
    await ensureMigrated()
    migrationSucceeded = true
  } catch {
    // Leave the fallback in place for this call and try again on the next.
  }
  return migrationSucceeded
}

function mergedValue(scoped: string, unscoped: string): string {
  // The index and journal keys hold lists: keep both lists' entries.
  try {
    const a = JSON.parse(scoped)
    const b = JSON.parse(unscoped)
    if (Array.isArray(a) && Array.isArray(b)) {
      const seen = new Set<string>()
      return JSON.stringify([...a, ...b].filter(item => {
        const key = JSON.stringify(item)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      }))
    }
  } catch { /* not a list: the account's own value wins */ }
  return scoped
}

async function unscopedKeys(): Promise<string[]> {
  if (Platform.OS === "web") {
    const storage = browserStorage()
    if (!storage) return []
    const keys: string[] = []
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (key?.startsWith(WEB_PREFIX) && !key.startsWith(`${WEB_PREFIX}${OWNER_PREFIX}`)) keys.push(key.slice(WEB_PREFIX.length))
    }
    return keys
  }
  await ensureDir()
  const files = await FileSystem.readDirectoryAsync(DIR)
  return files.map(keyFromFile).filter((key): key is string => key !== null && !key.startsWith(OWNER_PREFIX))
}

/** Move every unowned key under the account, merging lists, then remove the unowned copy. */
async function adoptUnscopedClinicalData(ownerId: string): Promise<void> {
  await migrationComplete()
  const prefix = `${OWNER_PREFIX}${encodeURIComponent(ownerId)}:`
  for (const key of await unscopedKeys()) {
    const value = await readFile(key)
    if (value === null) continue
    const existing = await readFile(`${prefix}${key}`)
    await writeFile(`${prefix}${key}`, existing === null ? value : mergedValue(existing, value))
    await deleteFile(key)
  }
}

/**
 * Durable clinical working data belongs in the app's private files, not in
 * Android's small secret store. Reads retain a SecureStore fallback so queued
 * edits from older releases migrate without being discarded.
 */
export const clinicalSyncKv: KVAdapter = {
  async get(key) {
    const { owner, changed } = await settledOwner()
    if (changed) return null
    const storageKey = scopedKeyFor(owner, key)
    if (!storageKey) return null
    const migrated = await migrationComplete()
    const fileValue = await readFile(storageKey)
    if (fileValue !== null) return fileValue
    return migrated ? null : migrateValue(storageKey)
  },
  async set(key, value) {
    const { owner, changed } = await settledOwner()
    if (changed) throw new Error("Clinical sync account changed before the write")
    const storageKey = scopedKeyFor(owner, key)
    if (!storageKey) throw new Error("Clinical sync account is not selected")
    const migrated = await migrationComplete()
    await writeFile(storageKey, value)
    if (!migrated) await SecureStore.deleteItemAsync(storageKey).catch(() => {})
  },
  async delete(key) {
    const { owner, changed } = await settledOwner()
    if (changed) return
    const storageKey = scopedKeyFor(owner, key)
    if (!storageKey) return
    const migrated = await migrationComplete()
    await deleteFile(storageKey)
    if (!migrated) await SecureStore.deleteItemAsync(storageKey).catch(() => {})
  },
  async keys(prefix) {
    const { owner, changed } = await settledOwner()
    if (changed || !owner) return []
    await migrationComplete()
    const ownerPrefix = `${OWNER_PREFIX}${encodeURIComponent(owner)}:`
    if (Platform.OS === "web") {
      const storage = browserStorage()
      if (!storage) return []
      const keys: string[] = []
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index)
        if (key?.startsWith(`${WEB_PREFIX}${ownerPrefix}`)) {
          const clinicalKey = key.slice(WEB_PREFIX.length + ownerPrefix.length)
          if (clinicalKey.startsWith(prefix)) keys.push(clinicalKey)
        }
      }
      return keys
    }
    await ensureDir()
    const files = await FileSystem.readDirectoryAsync(DIR)
    return files
      .map(keyFromFile)
      .filter((key): key is string => key !== null && key.startsWith(ownerPrefix))
      .map(key => key.slice(ownerPrefix.length))
      .filter(key => key.startsWith(prefix))
  },
}
