import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { PanResponder, Pressable, Text, useWindowDimensions, View, type ViewInstance } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { colors, withAlpha } from "@/theme/colors"
import type { ClinicalNumberChange } from "@/lib/clinical-number-entry"
import { createGestureHandle } from "@/lib/gesture-lock"
import { HELD_CONTROL_STYLE } from "@/lib/gesture-style"
import { hapticKey, hapticTick } from "@/lib/haptic"
import { pressKeypadKey } from "@/lib/keypad-entry"
import { clamp } from "@/lib/clinical-number-format"
import { usePreferences, type ClinicalStringKey } from "@/lib/preferences-context"
import {
  getIcd10BodySystem,
  ICD10_BODY_SYSTEM_ORDER,
  type BodySystem,
} from "@lospor/core/preop"
import { HoldRepeatPressable } from "@/components/HoldRepeatPressable"; import { useUsualVital } from "@/components/ValueCheck"; import type { UsualVital } from "@lospor/core/value-checks"

function impact() {
  hapticTick()
}


export { AsaPicker } from "./AsaPicker"

export function SegmentButton({ label, selected, onPress, flex = 1, disabled = false }: {
  label: string
  selected: boolean
  onPress: () => void
  flex?: number
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={() => { impact(); onPress() }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      style={{
        flex,
        minHeight: 48,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primarySoft : colors.surface,
        paddingHorizontal: 10,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: selected ? colors.primary : colors.textSecondary, fontSize: 14, fontWeight: "900" }}>{label}</Text>
    </Pressable>
  )
}

export function SegmentedSelect<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string; disabled?: boolean }[]
  value?: T
  onChange: (value: T) => void
}) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {options.map((option) => (
        <SegmentButton
          key={option.value}
          label={option.label}
          selected={value === option.value}
          disabled={option.disabled}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  )
}

export { BloodGrid } from "./BloodGrid"

// The band words are clinical vocabulary, resolved in core like every other
// clinical word. This file used to carry its own table with the same
// thresholds, so the preop form and the case summary could describe the same
// score differently.
export { apfelRiskLabel, rcriRiskLabel, stopBangRiskLabel } from "@/lib/case-detail-summary"

const BODY_SYSTEM_TC: Record<string, ClinicalStringKey> = {
  "Cardiovascular":             "sysCardiovascular",
  "Respiratory":                "sysRespiratory",
  "Neurological / Psychiatric": "sysNeuroPsychiatric",
  "Endocrine / Metabolic":      "sysEndocrineMetabolic",
  "Gastrointestinal / Hepatic": "sysGastroHepatic",
  "Renal / Urological":         "sysRenalUrological",
  "Haematological":             "sysHaematological",
  "Musculoskeletal":            "sysMusculoskeletal",
  "Neoplasms":                  "sysNeoplasms",
  "Infectious diseases":        "sysInfectious",
  "Ophthalmological / ENT":     "sysOphthalmENT",
  "Obstetric":                  "sysObstetric",
  "Congenital":                 "sysCongenital",
  "Other":                      "sysOther",
}

const SYSTEM_HEX: Record<BodySystem, string> = {
  "Cardiovascular":             "#ef4444",
  "Respiratory":                "#38bdf8",
  "Neurological / Psychiatric": "#a78bfa",
  "Endocrine / Metabolic":      "#fbbf24",
  "Gastrointestinal / Hepatic": "#f97316",
  "Renal / Urological":         "#2dd4bf",
  "Haematological":             "#fb7185",
  "Musculoskeletal":            "#84cc16",
  "Neoplasms":                  "#f472b6",
  "Infectious diseases":        "#d97706",
  "Ophthalmological / ENT":     "#22d3ee",
  "Obstetric":                  "#e879f9",
  "Congenital":                 "#818cf8",
  "Other":                      "#94a3b8",
}

function getBodySystem(code: string): BodySystem {
  return getIcd10BodySystem(code) as BodySystem
}

export function ComorbiditiesBySystem({ items, onRemove }: { items: { label: string; code?: string }[]; onRemove: (label: string) => void }) {
  const { tc } = usePreferences()
  if (items.length === 0) return null
  const grouped: Partial<Record<BodySystem, typeof items>> = {}
  for (const item of items) {
    const system = getBodySystem(item.code ?? "")
    if (!grouped[system]) grouped[system] = []
    grouped[system]!.push(item)
  }
  return (
    <View style={{ marginTop: 12, gap: 10 }}>
      {ICD10_BODY_SYSTEM_ORDER.filter(s => grouped[s]).map(system => {
        const col = SYSTEM_HEX[system]
        const tcKey = BODY_SYSTEM_TC[system]
        return (
          <View key={system}>
            <Text style={{ color: col, fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 6 }}>{tcKey ? tc(tcKey) : system}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {grouped[system]!.map(item => (
                <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: col + "18", borderWidth: 1, borderColor: col + "55" }}>
                  <Text style={{ color: col, fontSize: 12, fontWeight: "700", flexShrink: 1 }}>{item.label}</Text>
                  <Pressable accessibilityRole="button" onPress={() => onRemove(item.label)} hitSlop={6}>
                    <Text style={{ color: col, fontSize: 12, fontWeight: "700", opacity: 0.7 }}>×</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        )
      })}
    </View>
  )
}

export { ScoreBadge } from "./ScoreBadge"
export { GuptaRiskCard } from "./GuptaRiskCard"

export function MetricBadge({ label, value, unit, tone = colors.primary }: { label: string; value: string; unit: string; tone?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: withAlpha(tone, "55"), borderRadius: 15, paddingVertical: 12, alignItems: "center" }}>
      <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "900" }}>{label}</Text>
      <Text style={{ color: tone, fontSize: 22, fontWeight: "900", marginTop: 3, fontVariant: ["tabular-nums"] }}>
        {value}<Text style={{ color: colors.textMuted, fontSize: 12 }}> {unit}</Text>
      </Text>
    </View>
  )
}

function roundToStep(value: number, step: number, precision: number) {
  return Number((Math.round(value / step) * step).toFixed(Math.max(precision, 2)))
}

function formatClinicalValue(value: number | undefined, precision: number) {
  if (value == null) return "-"
  return precision > 0 ? value.toFixed(precision).replace(/\.0+$/, "") : String(Math.round(value))
}

export function VitalStepper({ value, onChange, min, max, step = 1, precision = 0, unit, placeholder = "-", startAt }: {
  value?: number | null
  onChange: ClinicalNumberChange
  min: number
  max: number
  step?: number
  precision?: number
  unit?: string
  placeholder?: string; startAt?: number
}) {
  const { t } = usePreferences()
  const [keypadOpen, setKeypadOpen] = useState(false)
  const [keypadText, setKeypadText] = useState("")
  // The numpad opens on the field's value; the first digit typed replaces it.
  const keypadFreshRef = useRef(false)
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const [trackWidth, setTrackWidth] = useState(1)
  const fieldRef = useRef<ViewInstance>(null)
  const trackXRef = useRef(0)
  const { height: screenHeight, width: screenWidth } = useWindowDimensions()

  const commit = useCallback((next: number | undefined) => {
    hapticTick()
    if (next == null) {
      onChange(null)
      return
    }
    onChange(clamp(roundToStep(next, step, precision), min, max))
  }, [max, min, onChange, precision, step])

  const nudge = useCallback((direction: -1 | 1) => {
    commit(value == null && startAt != null ? startAt : (value ?? min) + direction * step)
  }, [commit, min, startAt, step, value])

  const setFromPageX = useCallback((pageX: number) => {
    const ratio = clamp((pageX - trackXRef.current) / Math.max(1, trackWidth), 0, 1)
    commit(min + ratio * (max - min))
  }, [commit, max, min, trackWidth])

  const hold = useMemo(createGestureHandle, [])
  useEffect(() => hold.end, [hold])
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // Dragging a vital slider is a horizontal gesture, and so is the intraop
    // tab swipe one level up. React Native grants a termination request by
    // default, so the parent used to take the gesture mid-drag and change tab
    // while the clinician was still setting a value. Refuse to hand it over:
    // once this slider has the gesture, it keeps it until the finger lifts.
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: (event) => {
      hold.start()
      setFromPageX(event.nativeEvent.pageX)
    },
    onPanResponderMove: (_, gesture) => {
      setFromPageX(gesture.moveX)
    },
    onPanResponderRelease: () => hold.end(),
    onPanResponderTerminate: () => hold.end(),
  }), [hold, setFromPageX])

  function openKeypad() {
    setKeypadText(value != null ? formatClinicalValue(value, precision) : "")
    keypadFreshRef.current = value != null
    fieldRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height })
      setKeypadOpen(true)
    })
  }

  function closeKeypad() {
    const parsed = Number(keypadText.replace(",", "."))
    if (keypadText.trim() && Number.isFinite(parsed)) commit(parsed)
    setKeypadOpen(false)
  }

  function pressKey(key: string) {
    hapticKey()
    const replace = keypadFreshRef.current
    // Ended here, not inside the updater: two quick taps must not both replace.
    // A point where there are no decimals changes nothing and keeps it ready.
    if (!(key === "." && precision === 0)) keypadFreshRef.current = false
    setKeypadText((current) => pressKeypadKey(current, key, { precision, replace }))
  }

  const ratio = value == null ? 0 : (clamp(value, min, max) - min) / (max - min)

  // As wide as its field, but never narrower than a thumb needs nor, on a wide screen, stretched from edge to edge.
  const KEYPAD_MIN_W = 268
  const keypadWidth = Math.min(420, Math.max(KEYPAD_MIN_W, anchor?.width ?? KEYPAD_MIN_W))
  const keypadLeft  = anchor
    ? keypadWidth <= (anchor.width ?? 0)
      ? anchor.x + ((anchor.width ?? 0) - keypadWidth) / 2     // centred under a wide field
      : Math.max(8, Math.min(anchor.x, screenWidth - keypadWidth - 8)) // shift left if it would overflow
    : 8
  const keypadTop = anchor ? Math.max(8, Math.min(anchor.y, screenHeight - 330)) : 0

  return (
    <View style={{ gap: 9 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <HoldRepeatPressable
          testID="stepper-minus"
          onStep={() => nudge(-1)}
          style={{ width: 44, height: 44, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
        >
          <Text selectable={false} style={{ color: colors.textPrimary, fontSize: 24, fontWeight: "900" }}>-</Text>
        </HoldRepeatPressable>

        {/* The unit sits below the field, not inside it. Between the two 44px
            buttons a half-width field is only ~61px wide, and "130 mmHg" needs
            88px at the old 22/13 — it truncated to "13…". Measured: even at 15px
            it still overflowed, so shrinking the type alone could not fix it.
            The number alone needs 32px at 19 and fits with room to spare. */}
        <View ref={fieldRef} collapsable={false} style={{ flex: 1 }}>
          <Pressable accessibilityRole="button" onPress={openKeypad} style={{ minHeight: 44, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: colors.borderStrong }}>
            <Text numberOfLines={1} style={{ color: value == null ? colors.textMuted : colors.textPrimary, fontSize: 19, fontWeight: "900", fontVariant: ["tabular-nums"] }}>
              {value == null ? placeholder : formatClinicalValue(value, precision)}
            </Text>
          </Pressable>
          {unit ? (
            <Text numberOfLines={1} style={{ marginTop: 4, textAlign: "center", color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>
              {unit}
            </Text>
          ) : null}
        </View>

        <HoldRepeatPressable
          testID="stepper-plus"
          onStep={() => nudge(1)}
          style={{ width: 44, height: 44, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
        >
          <Text selectable={false} style={{ color: colors.textPrimary, fontSize: 24, fontWeight: "900" }}>+</Text>
        </HoldRepeatPressable>
      </View>

      <View
        ref={(node) => {
          if (!node) return
          node.measureInWindow((x) => { trackXRef.current = x })
        }}
        onLayout={(event) => setTrackWidth(Math.max(1, event.nativeEvent.layout.width))}
        style={[{ height: 28, justifyContent: "center" }, HELD_CONTROL_STYLE]}
        {...panResponder.panHandlers}
      >
        <View style={{ height: 5, borderRadius: 999, backgroundColor: colors.borderStrong }} />
        <View style={{ position: "absolute", left: `${ratio * 100}%`, width: 10, height: 22, marginLeft: -5, borderRadius: 5, backgroundColor: colors.textSecondary }} />
      </View>

      <Modal visible={keypadOpen && anchor != null} transparent animationType="fade" onRequestClose={closeKeypad}>
        <Pressable onPress={closeKeypad} style={{ flex: 1, backgroundColor: "transparent" }}>
          <Pressable
            onPress={(event) => event.stopPropagation?.()}
            style={{ position: "absolute", left: keypadLeft, top: keypadTop, width: keypadWidth }}
          >
            <View style={{ borderRadius: 18, borderCurve: "continuous", borderWidth: 1, borderColor: withAlpha(colors.primary, "66"), backgroundColor: colors.surface, padding: 8, boxShadow: "0 16px 34px rgba(0,0,0,0.32)" }}>
              <View style={{ minHeight: 54, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: withAlpha(colors.textPrimary, "24"), backgroundColor: withAlpha(colors.textPrimary, "10"), alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                <Text style={{ color: keypadText ? colors.textPrimary : colors.textMuted, fontSize: 25, fontWeight: "900", fontVariant: ["tabular-nums"] }}>
                  {keypadText || "-"}{unit && keypadText ? <Text style={{ color: colors.textMuted, fontSize: 13 }}> {unit}</Text> : null}
                </Text>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", precision > 0 ? "." : "clear", "0", "back"].map((key) => (
                  <Pressable accessibilityRole="button" key={key} onPress={() => pressKey(key)} style={{ width: "31.5%", minHeight: 48, borderRadius: 14, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ color: colors.textPrimary, fontSize: key.length === 1 ? 21 : 13, fontWeight: "900" }}>
                      {key === "back" ? t("back") : key === "clear" ? t("keypadClear") : key}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

export function VitalNumber({ label, unit, value, onChange, unobtainable, onToggleUnobtainable, min, max, step = 1, precision = 0, labelUnableToObtain, required = false, error, check, usual }: {
  label: string
  unit: string
  value?: number | null
  onChange: ClinicalNumberChange
  unobtainable: boolean
  onToggleUnobtainable: () => void
  min: number
  max: number
  step?: number
  precision?: number
  labelUnableToObtain?: string
  required?: boolean
  error?: string; check?: ReactNode; usual?: UsualVital
}) {
  const { tc } = usePreferences(); const startAt = useUsualVital(usual, unit)
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        {/* The label yields and truncates; the pill keeps its size. At half
            width the two together overflowed, and it was the pill that got
            clipped by the neighbouring column. */}
        <Text numberOfLines={1} style={{ flexShrink: 1, minWidth: 0, color: colors.textSecondary, fontSize: 13, fontWeight: "900" }}>{label}{required && <Text style={{ color: colors.danger }}> *</Text>}</Text>
        <Pressable accessibilityRole="button"
          onPress={() => { impact(); onToggleUnobtainable() }}
          style={{
            borderRadius: 999,
            borderWidth: 1,
            borderColor: unobtainable ? colors.warning : colors.border,
            backgroundColor: unobtainable ? withAlpha(colors.warning, "18") : colors.surface,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
        >
          <Text style={{ color: unobtainable ? colors.warning : colors.textMuted, fontSize: 12, fontWeight: "900" }}>{labelUnableToObtain ?? tc("unableToObtain")}</Text>
        </Pressable>
      </View>
      {unobtainable ? (
        <View style={{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, justifyContent: "center", paddingHorizontal: 12 }}>
          <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: "800" }}>{tc("vitalNotAvailable")}</Text>
        </View>
      ) : (
        // No placeholder: the label is already above this row. Passing it here
        // rendered the field's own name a second time at value size, which on a
        // narrow phone overflowed into the +/- buttons.
        <VitalStepper value={value} onChange={(next) => { impact(); onChange(next) }} min={min} max={max} step={step} precision={precision} unit={unit} startAt={startAt} />
      )}
      {error ? <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{error}</Text> : null}{unobtainable ? null : check}
    </View>
  )
}

export { ManualLabPanel } from "@/components/preop/ManualLabPanel"

