import { caseClockParts } from "@/lib/case-clock"
import { serverNow } from "@/lib/server-clock"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Platform, Pressable, ScrollView, Text, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { tubeDepthFromDigits, type TubeDepthWheel } from "@lospor/core/airway-smart"
import { formatClockTime, parseTypedTime } from "@lospor/core/time-entry"
import { useShade } from "@/theme/colors"
import { hapticTick } from "@/lib/haptic"

/**
 * One looping wheel column (10.8.0), the same as the web's: values repeat
 * above and below so the end leads back to the start; it snaps, and the
 * centred value is the chosen one. Each row is a 44 px target.
 */
const ITEM = 44
const REPEATS = 5

export function WheelColumn({ values, value, onChange, format, label, testID }: {
  values: number[]
  value: number
  onChange: (value: number) => void
  format?: (value: number) => string
  label: string
  testID?: string
}) {
  const shade = useShade()
  const ref = useRef<ScrollViewInstance | null>(null)
  const count = values.length
  const middle = Math.floor(REPEATS / 2) * count
  const index = Math.max(0, values.indexOf(value))

  // True from the first touch until the column has come to rest: the centred value is taken live meanwhile, and the column is not
  // moved from outside (the value coming back from the parent) nor pulled to the middle repeat until it stops.
  const moving = useRef(false)
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (rest.current) clearTimeout(rest.current) }, [])
  const latest = useRef(value)
  useEffect(() => { latest.current = value }, [value])

  useEffect(() => {
    if (moving.current) return
    const timer = setTimeout(() => ref.current?.scrollTo({ y: (middle + index) * ITEM, animated: false }), 0)
    return () => clearTimeout(timer)
  }, [index, middle])

  const rested = (y: number) => {
    const position = Math.round(y / ITEM)
    const next = values[((position % count) + count) % count]
    moving.current = false
    ref.current?.scrollTo({ y: (middle + values.indexOf(next)) * ITEM, animated: false })
    if (next !== latest.current) { latest.current = next; onChange(next) }
  }

  // The value under the centre is the chosen one as the column moves; nothing to tap afterwards. Every scroll counts, from a
  // finger, a mouse wheel or a browser: the touch-only drag and momentum events never fire in the PWA's browser, so the column is
  // taken to be at rest when it has stopped moving for a moment.
  const follow = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y
    const position = Math.round(y / ITEM)
    const next = values[((position % count) + count) % count]
    if (next !== latest.current) {
      moving.current = true
      latest.current = next
      onChange(next)
      hapticTick()
    }
    if (moving.current) {
      if (rest.current) clearTimeout(rest.current)
      rest.current = setTimeout(() => rested(y), 140)
    }
  }

  return (
    <View style={{ height: ITEM * 5, width: 76 }} accessibilityLabel={label} testID={testID}>
      <View pointerEvents="none" style={{ position: "absolute", left: 4, right: 4, top: ITEM * 2, height: ITEM, borderRadius: 10, borderWidth: 1, borderColor: shade("#334155"), backgroundColor: shade("#ffffff10") }} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="normal"
        scrollEventThrottle={16}
        onScroll={follow}
        onMomentumScrollEnd={event => rested(event.nativeEvent.contentOffset.y)}
        onScrollEndDrag={event => { if (!event.nativeEvent.velocity?.y) rested(event.nativeEvent.contentOffset.y) }}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
      >
        {Array.from({ length: REPEATS * count }, (_, i) => values[i % count]).map((item, i) => (
          <TouchableOpacity accessibilityRole="button" key={i} onPress={() => { hapticTick(); onChange(item) }} style={{ height: ITEM, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 20, fontVariant: ["tabular-nums"], fontWeight: item === value ? "800" : "500", color: item === value ? shade("#f8fafc") : shade("#64748b") }}>
              {format ? format(item) : item}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  )
}

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = Array.from({ length: 60 }, (_, i) => i)
const two = (value: number) => String(value).padStart(2, "0")

/** Digits typed this long apart begin a new time. */
const TYPING_PAUSE_MS = 1500

/**
 * The digits typed so far after one more key (10.9.0): a digit is added (the last four kept), Backspace takes one back, and
 * a pause starts a new time. Null for a key that is not part of a time.
 */
export function typedTimeStep(state: { digits: string; at: number }, key: string, now: number): { digits: string; at: number } | null {
  const fresh = now - state.at > TYPING_PAUSE_MS
  if (/^\d$/.test(key)) return { digits: ((fresh ? "" : state.digits) + key).slice(-4), at: now }
  if (key === "Backspace" && !fresh && state.digits) return { digits: state.digits.slice(0, -1), at: now }
  return null
}

/** The digits typed on a keyboard while a wheel is open, as they grow; typing in another field of the sheet is left alone. */
function useTypedDigits(onDigits: (digits: string) => void) {
  const latest = useRef(onDigits)
  useEffect(() => { latest.current = onDigits }, [onDigits])
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return
    let typed = { digits: "", at: 0 }
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return
      const next = typedTimeStep(typed, event.key, Date.now())
      if (!next) return
      event.preventDefault()
      typed = next
      latest.current(next.digits)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
}

/**
 * The one time entry of the PWA (10.8.0): hours 00-23 and minutes 00-59, looping, the same wheels as the web's.
 *
 * There is no box to type in (10.9.0): in the PWA, digits typed on a keyboard while the wheels are open turn them -- 2243
 * sets 22:43 -- and Backspace takes the last digit back, unless the typing is in another field of the sheet. A finger turns
 * the wheels.
 */
export function TimeWheel({ hour, minute, onChange, labels }: {
  hour: number
  minute: number
  onChange: (value: { hour: number; minute: number }) => void
  labels: { hours: string; minutes: string; typed?: string }
}) {
  const shade = useShade()
  useTypedDigits(digits => {
    const parsed = digits.length >= 3 ? parseTypedTime(digits) : null
    if (parsed) onChange(parsed)
  })
  return (
    <View testID="time-wheel" accessibilityLabel={labels.typed ?? labels.hours} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }}>
      <WheelColumn values={HOURS} value={hour} format={two} label={labels.hours} testID="time-wheel-hours" onChange={next => onChange({ hour: next, minute })} />
      <Text style={{ color: shade("#94a3b8"), fontSize: 24, fontWeight: "800" }}>:</Text>
      <WheelColumn values={MINUTES} value={minute} format={two} label={labels.minutes} testID="time-wheel-minutes" onChange={next => onChange({ hour, minute: next })} />
    </View>
  )
}

/** The sheet a wheel opens in, with Cancel and OK. */
function WheelSheet({ labels, testID, onClose, onConfirm, children }: {
  labels: { cancel: string; confirm: string }
  testID?: string
  onClose: () => void
  onConfirm: () => void
  children: ReactNode
}) {
  const shade = useShade()
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: shade("#000000") + "88", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable style={{ backgroundColor: shade("#0f172a"), borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 }} onPress={() => {}}>
          {children}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
            <TouchableOpacity accessibilityRole="button" onPress={onClose} style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: shade("#334155"), alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: shade("#cbd5e1"), fontWeight: "700", fontSize: 15 }}>{labels.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" testID={testID ? `${testID}-ok` : undefined} onPress={onConfirm}
              style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: shade("#2563eb"), alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: shade("#ffffff"), fontWeight: "800", fontSize: 15 }}>{labels.confirm}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/**
 * A time field that opens the wheel (10.8.0): the PWA's start and end of
 * anaesthesia, as the web's. Opens on the field's time, or on now when empty.
 */
export function TimeWheelField({ value, placeholder, onCommit, labels, testID }: {
  value: string
  placeholder: string
  onCommit: (hhmm: string) => void
  labels: { hours: string; minutes: string; typed?: string; cancel: string; confirm: string }
  testID?: string
}) {
  const shade = useShade()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ hour: 0, minute: 0 })
  const start = () => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value)
    setDraft(match ? { hour: Number(match[1]), minute: Number(match[2]) } : caseClockParts(serverNow()))
    setOpen(true)
  }
  return (
    <>
      <TouchableOpacity testID={testID} onPress={start} accessibilityRole="button"
        style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: shade("#2a3a4a"), backgroundColor: shade("#111111"), alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"], color: value ? shade("#f8fafc") : shade("#475569") }}>{value || placeholder}</Text>
      </TouchableOpacity>
      {open ? (
        <WheelSheet labels={labels} testID={testID} onClose={() => setOpen(false)} onConfirm={() => { onCommit(formatClockTime(draft)); setOpen(false) }}>
          <TimeWheel hour={draft.hour} minute={draft.minute} onChange={setDraft} labels={labels} />
        </WheelSheet>
      ) : null}
    </>
  )
}

/** The depth wheel itself: one column, in cm, turned by a finger or by typed digits. */
function DepthWheel({ values, value, onChange, label }: { values: number[]; value: number; onChange: (value: number) => void; label: string }) {
  const shade = useShade()
  useTypedDigits(digits => {
    const typed = tubeDepthFromDigits(digits, values)
    if (typed != null) onChange(typed)
  })
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }}>
      <WheelColumn values={values} value={value} label={label} testID="depth-wheel" onChange={onChange} />
      <Text style={{ color: shade("#94a3b8"), fontSize: 20, fontWeight: "800" }}>cm</Text>
    </View>
  )
}

/** A tube's depth (10.18.0), entered as a time is: a field that opens the wheel in a sheet. 0 on the wheel leaves it empty. */
export function DepthWheelField({ wheel, value, onCommit, label, suggestedLabel, labels, testID }: {
  wheel: TubeDepthWheel
  value: number | null
  onCommit: (value: number | null) => void
  label: string
  suggestedLabel: string
  labels: { cancel: string; confirm: string }
  testID?: string
}) {
  const shade = useShade()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(0)
  const start = () => { setDraft(value ?? wheel.suggested ?? 0); setOpen(true) }
  return (
    <>
      <TouchableOpacity testID={testID} onPress={start} accessibilityRole="button"
        style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: shade("#2a3a4a"), backgroundColor: shade("#111111"), alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"], color: value ? shade("#f8fafc") : shade("#475569") }}>
          {value ? `${value} cm` : "–"}
          {value && value === wheel.suggested ? <Text style={{ fontSize: 14, color: shade("#94a3b8") }}>{`  ${suggestedLabel}`}</Text> : null}
        </Text>
      </TouchableOpacity>
      {open ? (
        <WheelSheet labels={labels} testID={testID} onClose={() => setOpen(false)} onConfirm={() => { onCommit(draft || null); setOpen(false) }}>
          <DepthWheel values={wheel.values} value={draft} label={label} onChange={setDraft} />
        </WheelSheet>
      ) : null}
    </>
  )
}
