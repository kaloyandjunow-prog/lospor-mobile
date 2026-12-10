import { useEffect, useMemo, useRef, useState } from "react"
import { Pressable, ScrollView, Text, useWindowDimensions, View, type ViewInstance, type ScrollViewInstance } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { hapticConfirm, hapticKey, hapticTick } from "@/lib/haptic"
import { resolveNumberEntry, type ClinicalNumberChange } from "@/lib/clinical-number-entry"
import { colors, withAlpha } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import { OverflowCueScrollView } from "@/components/intraop/OverflowCueScrollView"
import { parseClinicalNumber } from "@/lib/clinical-number"
import { pressKeypadKey } from "@/lib/keypad-entry"
import { HoldRepeatPressable } from "./HoldRepeatPressable"
import { clamp, formatValue } from "@/lib/clinical-number-format"
export { parseClinicalNumber } from "@/lib/clinical-number"

type Props = {
  label?: string
  value?: number | null // null = explicitly cleared; reads below use `value == null`
  onChange: ClinicalNumberChange
  unit?: string
  min?: number
  max?: number
  step?: number
  precision?: number
  quickValues?: number[]
  placeholder?: string
  showSteppers?: boolean
}

const WHEEL_ROW_HEIGHT = 42
const WHEEL_VISIBLE_ROWS = 5
const WHEEL_HEIGHT = WHEEL_ROW_HEIGHT * WHEEL_VISIBLE_ROWS + 12
const KEYPAD_HEIGHT = 336

type AnchorRect = {
  x: number
  y: number
  width: number
  height: number
}

export function ClinicalNumberInput({
  label,
  value,
  onChange,
  unit,
  min = 0,
  max = 999,
  step = 1,
  precision = 0,
  quickValues = [],
  placeholder = "-",
  showSteppers = true,
}: Props) {
  const { t, tc } = usePreferences()
  const [wheelOpen, setWheelOpen] = useState(false)
  const [entryMode, setEntryMode] = useState<"wheel" | "keypad">("wheel")
  const [keypadText, setKeypadText] = useState("")
  // The keypad shows the field's value; the first digit typed replaces it.
  const keypadFreshRef = useRef(false)
  const [visualIndex, setVisualIndex] = useState(0)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const { height: screenHeight } = useWindowDimensions()
  const fieldRef = useRef<ViewInstance>(null)
  const wheelRef = useRef<ScrollViewInstance>(null)
  const wheelIndexRef = useRef(0)
  const momentumActiveRef = useRef(false)
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestOffsetRef = useRef(0)
  const dragRunRef = useRef(0)

  const wheelValues = useMemo(() => {
    const values: number[] = []
    const round = (next: number) => Number(next.toFixed(Math.max(precision, 2)))

    // Weight is deliberately non-uniform, because the granularity a clinician
    // needs tracks the size of the patient. A neonate is weighed to a tenth of
    // a kilogram; nobody records a 60 kg adolescent as 60.4.
    //
    // The bands are driven by the caller's step so the adult ladder is
    // unchanged (0.5 kg to 20, then whole kilograms), while a paediatric one
    // asking for 0.1 gets tenths only where they mean something. Generating
    // 0.1 across the whole range instead produced about seven thousand rows,
    // every one of them rendered eagerly into a ScrollView.
    if (unit === "kg" && step < 1 && max > 20) {
      const bands: [number, number, number][] = [
        [min, Math.min(10, max), step],
        [Math.max(min, 10), Math.min(20, max), Math.max(step, 0.5)],
        [Math.max(min, 20), max, 1],
      ]
      for (const [from, to, increment] of bands) {
        for (let next = from; next <= to; next += increment) values.push(round(next))
      }
      return Array.from(new Set(values)).sort((left, right) => left - right)
    }

    const count = Math.floor((max - min) / step)
    for (let i = 0; i <= count; i += 1) values.push(round(min + i * step))
    return values
  }, [max, min, precision, step, unit])

  const selectedIndex = useMemo(() => {
    if (value == null) return 0
    const safe = clamp(value, min, max)
    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    wheelValues.forEach((candidate, index) => {
      const distance = Math.abs(candidate - safe)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = index
      }
    })
    return nearestIndex
  }, [max, min, value, wheelValues])

  useEffect(() => {
    if (!wheelOpen) return
    const timeout = setTimeout(() => {
      wheelRef.current?.scrollTo({ y: wheelIndexRef.current * WHEEL_ROW_HEIGHT, animated: false })
    }, 40)
    return () => clearTimeout(timeout)
  }, [wheelOpen])

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current)
    }
  }, [])

  function setNumber(next: number | null) {
    hapticConfirm()
    onChange(next)
  }

  function nudge(direction: -1 | 1) {
    const base = value ?? min
    setNumber(clamp(Number((base + direction * step).toFixed(Math.max(precision, 2))), min, max))
  }

  function openWheel() {
    const index = selectedIndex
    wheelIndexRef.current = index
    latestOffsetRef.current = index * WHEEL_ROW_HEIGHT
    setVisualIndex(index)
    setKeypadText(value != null ? formatValue(value, precision) : formatValue(wheelValues[index] ?? min, precision))
    keypadFreshRef.current = true
    setEntryMode("wheel")
    fieldRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height })
      setWheelOpen(true)
    })
  }

  function previewIndex(index: number, haptic = true) {
    const safeIndex = clamp(index, 0, wheelValues.length - 1)
    if (safeIndex === wheelIndexRef.current) return
    wheelIndexRef.current = safeIndex
    setVisualIndex(safeIndex)
    if (!haptic) return
    hapticTick()
  }

  function previewValue(next: number) {
    const safe = clamp(next, min, max)
    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    wheelValues.forEach((candidate, index) => {
      const distance = Math.abs(candidate - safe)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = index
      }
    })
    wheelIndexRef.current = nearestIndex
    latestOffsetRef.current = nearestIndex * WHEEL_ROW_HEIGHT
    setVisualIndex(nearestIndex)
  }

  function settleWheel(offsetY = latestOffsetRef.current) {
    const clampedOffset = clamp(offsetY, 0, Math.max(0, (wheelValues.length - 1) * WHEEL_ROW_HEIGHT))
    const index = clamp(Math.round(clampedOffset / WHEEL_ROW_HEIGHT), 0, wheelValues.length - 1)
    latestOffsetRef.current = index * WHEEL_ROW_HEIGHT
    momentumActiveRef.current = false
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
    previewIndex(index)
  }

  function commitAndClose() {
    const next = resolveNumberEntry({
      entryMode,
      keypadText,
      wheelValue: wheelValues[wheelIndexRef.current],
      clamp: v => clamp(v, min, max),
    })
    if (next !== undefined) setNumber(next)
    momentumActiveRef.current = false
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
    setWheelOpen(false)
  }

  function scheduleFallbackSettle(runId: number) {
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current)
    settleTimerRef.current = setTimeout(() => {
      if (runId !== dragRunRef.current) return
      settleWheel(latestOffsetRef.current)
    }, 180)
  }

  function pressKey(key: string) {
    hapticKey()
    if (key === "clear") {
      keypadFreshRef.current = false
      setKeypadText("")
      return
    }
    const replace = keypadFreshRef.current
    // Ended here, not inside the updater: two quick taps must not both replace.
    if (!(key === "." && precision === 0)) keypadFreshRef.current = false
    setKeypadText((current) => {
      const next = pressKeypadKey(current, key, { precision, replace })
      if (key !== "back" || next !== current) {
        const parsed = parseClinicalNumber(next)
        if (parsed != null) previewValue(parsed)
      }
      return next
    })
  }

  const pickerHeight = entryMode === "keypad" ? KEYPAD_HEIGHT : WHEEL_HEIGHT + 42
  const wheelTop = anchor ? Math.max(8, Math.min(anchor.y, screenHeight - pickerHeight - 8)) : 0

  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "800" }}>{label}</Text> : null}

      {quickValues.length > 0 ? (
        <OverflowCueScrollView horizontal edgeColor={colors.background} cueColor={colors.textSecondary} startLabel="Scroll choices left" endLabel="Scroll choices right" contentContainerStyle={{ gap: 8 }}>
          {quickValues.map((quick) => {
            const selected = value === quick
            return (
              <Pressable
                key={quick}
                onPress={() => setNumber(quick)}
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.primarySoft : colors.surfaceRaised,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ color: selected ? colors.textPrimary : colors.textSecondary, fontSize: 13, fontWeight: "900" }}>
                  {formatValue(quick, precision)}
                </Text>
              </Pressable>
            )
          })}
        </OverflowCueScrollView>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        {showSteppers ? (
          <HoldRepeatPressable
            onStep={() => nudge(-1)}
            style={{ width: 44, height: 44, borderRadius: 14, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
          >
            <Text selectable={false} style={{ color: colors.textPrimary, fontSize: 24, fontWeight: "800" }}>-</Text>
          </HoldRepeatPressable>
        ) : null}
        <View ref={fieldRef} collapsable={false} style={{ flex: 1 }}>
          <View style={{ opacity: wheelOpen ? 0 : 1 }}>
            <Pressable
              onPress={openWheel}
              style={{ minHeight: 48, borderRadius: 14, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: withAlpha(colors.primary, "55") }}
            >
              <Text style={{ color: value == null ? colors.textMuted : colors.textPrimary, fontSize: 21, fontWeight: "900", fontVariant: ["tabular-nums"] }}>
                {value == null ? placeholder : formatValue(value, precision)}{unit ? <Text style={{ color: colors.textMuted, fontSize: 13 }}> {unit}</Text> : null}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700", marginTop: 2 }}>{tc("tapForWheel")}</Text>
            </Pressable>
          </View>

          <Modal visible={wheelOpen && anchor != null} transparent animationType="fade" onRequestClose={commitAndClose}>
            <Pressable onPress={commitAndClose} style={{ flex: 1, backgroundColor: "transparent" }}>
              <Pressable
                onPress={(event) => event.stopPropagation?.()}
                onStartShouldSetResponder={() => true}
                style={{
                  position: "absolute",
                  left: anchor?.x ?? 0,
                  top: wheelTop,
                  width: anchor?.width ?? "100%",
                }}
              >
            <View
              onStartShouldSetResponder={() => true}
              style={{
                borderRadius: 18,
                borderCurve: "continuous",
                borderWidth: 1,
                borderColor: withAlpha(colors.primary, "66"),
                backgroundColor: colors.surface,
                padding: 6,
                boxShadow: "0 16px 34px rgba(0,0,0,0.32)",
              }}
            >
              <View style={{ flexDirection: "row", gap: 6, marginBottom: 6 }}>
                {(["wheel", "keypad"] as const).map((mode) => (
                  <Pressable
                    key={mode}
                    onPress={() => { if (mode === "keypad") keypadFreshRef.current = true; setEntryMode(mode) }}
                    style={{
                      flex: 1,
                      minHeight: 34,
                      borderRadius: 11,
                      borderCurve: "continuous",
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: entryMode === mode ? withAlpha(colors.primary, "88") : colors.border,
                      backgroundColor: entryMode === mode ? colors.primarySoft : colors.surfaceRaised,
                    }}
                  >
                    <Text style={{ color: entryMode === mode ? colors.primary : colors.textSecondary, fontSize: 12, fontWeight: "900" }}>
                      {mode === "wheel" ? tc("wheelLabel") : "123"}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {entryMode === "wheel" ? (
              <View style={{ height: WHEEL_ROW_HEIGHT * WHEEL_VISIBLE_ROWS, overflow: "hidden", borderRadius: 14, borderCurve: "continuous" }}>
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: WHEEL_ROW_HEIGHT * 2,
                    height: WHEEL_ROW_HEIGHT,
                    borderRadius: 12,
                    borderCurve: "continuous",
                    backgroundColor: withAlpha(colors.textPrimary, "10"),
                    borderTopWidth: 1,
                    borderBottomWidth: 1,
                    borderColor: withAlpha(colors.textPrimary, "24"),
                    zIndex: 1,
                  }}
                />
                <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height: WHEEL_ROW_HEIGHT, backgroundColor: withAlpha(colors.surface, "DD"), zIndex: 2 }} />
                <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: WHEEL_ROW_HEIGHT, backgroundColor: withAlpha(colors.surface, "DD"), zIndex: 2 }} />
                <ScrollView
                  ref={wheelRef}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  alwaysBounceVertical={false}
                  overScrollMode="never"
                  snapToInterval={WHEEL_ROW_HEIGHT}
                  decelerationRate="fast"
                  onScroll={(event) => {
                    latestOffsetRef.current = event.nativeEvent.contentOffset.y
                    previewIndex(Math.round(event.nativeEvent.contentOffset.y / WHEEL_ROW_HEIGHT))
                  }}
                  scrollEventThrottle={16}
                  onScrollBeginDrag={() => {
                    dragRunRef.current += 1
                    momentumActiveRef.current = false
                    if (settleTimerRef.current) {
                      clearTimeout(settleTimerRef.current)
                      settleTimerRef.current = null
                    }
                  }}
                  onMomentumScrollBegin={() => {
                    momentumActiveRef.current = true
                    if (settleTimerRef.current) {
                      clearTimeout(settleTimerRef.current)
                      settleTimerRef.current = null
                    }
                  }}
                  onMomentumScrollEnd={(event) => {
                    latestOffsetRef.current = event.nativeEvent.contentOffset.y
                    settleWheel()
                  }}
                  onScrollEndDrag={(event) => {
                    latestOffsetRef.current = event.nativeEvent.contentOffset.y
                    const velocityY = Math.abs(event.nativeEvent.velocity?.y ?? 0)
                    if (velocityY > 0.15 || momentumActiveRef.current) {
                      scheduleFallbackSettle(dragRunRef.current)
                      return
                    }
                    settleWheel()
                  }}
                  contentContainerStyle={{ paddingVertical: WHEEL_ROW_HEIGHT * 2 }}
                >
                  {wheelValues.map((next, index) => {
                    const distance = Math.min(2, Math.abs(index - visualIndex))
                    const selected = index === visualIndex
                    return (
                      <Pressable
                        key={`${next}-${index}`}
                        onPress={() => {
                          previewIndex(index)
                          setNumber(next)
                          wheelRef.current?.scrollTo({ y: index * WHEEL_ROW_HEIGHT, animated: true })
                          commitAndClose()
                        }}
                        style={{ height: WHEEL_ROW_HEIGHT, alignItems: "center", justifyContent: "center" }}
                      >
                        <Text
                          style={{
                            color: selected ? colors.textPrimary : colors.textSecondary,
                            fontSize: selected ? 24 : 18,
                            fontWeight: selected ? "900" : "700",
                            opacity: selected ? 1 : distance === 1 ? 0.58 : 0.24,
                            fontVariant: ["tabular-nums"],
                            transform: [{ scale: selected ? 1 : distance === 1 ? 0.9 : 0.78 }],
                          }}
                        >
                          {formatValue(next, precision)}{unit ? ` ${unit}` : ""}
                        </Text>
                      </Pressable>
                    )
                  })}
                </ScrollView>
              </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <View style={{ minHeight: 54, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: withAlpha(colors.textPrimary, "24"), backgroundColor: withAlpha(colors.textPrimary, "10"), alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: keypadText ? colors.textPrimary : colors.textMuted, fontSize: 25, fontWeight: "900", fontVariant: ["tabular-nums"] }}>
                      {keypadText || "-"}{unit && keypadText ? <Text style={{ color: colors.textMuted, fontSize: 13 }}> {unit}</Text> : null}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", precision > 0 ? "." : "clear", "0", "back"].map((key) => (
                      <Pressable
                        key={key}
                        onPress={() => pressKey(key)}
                        style={{
                          width: "31.5%",
                          minHeight: 48,
                          borderRadius: 14,
                          borderCurve: "continuous",
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: colors.surfaceRaised,
                          borderWidth: 1,
                          borderColor: colors.border,
                        }}
                      >
                        <Text style={{ color: colors.textPrimary, fontSize: key.length === 1 ? 21 : 13, fontWeight: "900" }}>
                          {key === "back" ? t("back") : key === "clear" ? t("keypadClear") : key}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
              </Pressable>
            </Pressable>
          </Modal>
        </View>
        {showSteppers ? (
          <HoldRepeatPressable
            onStep={() => nudge(1)}
            style={{ width: 44, height: 44, borderRadius: 14, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
          >
            <Text selectable={false} style={{ color: colors.textPrimary, fontSize: 24, fontWeight: "800" }}>+</Text>
          </HoldRepeatPressable>
        ) : null}
      </View>
    </View>
  )
}
