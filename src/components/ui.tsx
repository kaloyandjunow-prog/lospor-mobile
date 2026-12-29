import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Platform, Switch, type TextInputProps } from "react-native"
import { colors, withAlpha, useShade, useThemeRefresh } from "@/theme/colors"
import { usePreferences, type AppLanguage } from "@/lib/preferences-context"
import { displayClinicalCode } from "@/lib/clinical-display"

/**
 * Shared boolean control. React Native Web gives a clicked switch the browser's
 * rectangular button focus ring, which is especially distracting in the dense
 * mobile settings rows. Keep the native switch and its semantics, but remove
 * that web-only outline from the control itself.
 */
export function BooleanSwitch({ style, ...props }: React.ComponentProps<typeof Switch>) {
  return (
    <Switch
      {...props}
      style={[Platform.OS === "web" ? { outlineWidth: 0 } : undefined, style]}
    />
  )
}

// ─── Colors (match web dark mode exactly) ────────────────────────────────────
// Screen bg:    #111111   →  bg-[#111111]
// Card bg:      #1c1c1c   →  bg-[#1c1c1c]
// Border:       #2e2e2e   →  border-[#2e2e2e]
// Primary btn:  blue-600  →  bg-blue-600
// Label:        slate-300
// Muted:        slate-500

// ─── Field wrapper ────────────────────────────────────────────────────────────
export function Field({
  label, error, required = false, children,
}: { label: string; error?: string; required?: boolean; children: React.ReactNode }) {
  useThemeRefresh()
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 6 }}>
        {label}{required && <Text style={{ color: colors.danger }}> *</Text>}
      </Text>
      {children}
      {error && <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{error}</Text>}
    </View>
  )
}

// ─── Styled text input ────────────────────────────────────────────────────────
export function StyledInput({ value, onChangeText, placeholder, keyboardType, multiline, numberOfLines, style, ...rest }: TextInputProps) {
  useThemeRefresh()
  return (
    <TextInput
      placeholderTextColor={colors.textMuted}
      placeholder={placeholder}
      keyboardType={keyboardType ?? "default"}
      value={value}
      onChangeText={onChangeText}
      multiline={multiline}
      numberOfLines={numberOfLines}
      style={[{
        backgroundColor: colors.surface,
        color: colors.textPrimary,
        borderRadius: 14,
        borderCurve: "continuous",
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 16,
        borderWidth: 1,
        borderColor: colors.border,
      }, multiline ? { minHeight: 80, textAlignVertical: "top" } : {}, style]}
      {...rest}
    />
  )
}

// ─── Section header ───────────────────────────────────────────────────────────
export function SectionHeader({ title }: { title: string }) {
  useThemeRefresh()
  return (
    <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.1, marginBottom: 10, marginTop: 20 }}>
      {title}
    </Text>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  useThemeRefresh()
  return (
    <View
      className={className}
      style={{ backgroundColor: colors.surfaceRaised, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: colors.border, overflow: "hidden" }}
    >
      {children}
    </View>
  )
}

// ─── Settings row ─────────────────────────────────────────────────────────────
export function SettingsRow({
  label, subtitle, onPress, rightElement, danger = false, last = false,
}: {
  label: string; subtitle?: string; onPress?: () => void
  rightElement?: React.ReactNode; danger?: boolean; last?: boolean
}) {
  useThemeRefresh()
  const Inner = (
    <View style={{ paddingHorizontal: 16, paddingVertical: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
      <View className="flex-1 mr-3">
        <Text style={{ color: danger ? colors.danger : colors.textPrimary, fontSize: 14, fontWeight: "700" }}>{label}</Text>
        {subtitle && <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }} numberOfLines={2}>{subtitle}</Text>}
      </View>
      {rightElement && <View>{rightElement}</View>}
    </View>
  )
  if (onPress) return <TouchableOpacity accessibilityRole="button" onPress={onPress}>{Inner}</TouchableOpacity>
  return Inner
}

// ─── Primary button ───────────────────────────────────────────────────────────
export function PrimaryButton({
  label, onPress, loading = false, disabled = false, color = "blue",
}: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean; color?: "blue" | "emerald" | "violet" | "indigo" | "red" | "amber" }) {
  const shade = useShade()
  const bg = {
    blue:    colors.primary,
    emerald: colors.success,
    violet:  colors.agent,
    indigo:  shade("#6366f1"),
    red:     colors.danger,
    amber:   colors.warning,
  }[color]
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      style={{ backgroundColor: bg, borderRadius: 14, borderCurve: "continuous", paddingVertical: 14, alignItems: "center", opacity: disabled || loading ? 0.6 : 1, boxShadow: `0 10px 24px ${withAlpha(bg, "33")}` }}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? <ActivityIndicator color={shade("#fff")} /> : <Text style={{ color: colors.background, fontWeight: "900", fontSize: 16 }}>{label}</Text>}
    </TouchableOpacity>
  )
}

// ─── Multi-select toggle pills ────────────────────────────────────────────────
export function MultiToggle({
  options, value, onChange,
}: { options: readonly { v: string; label: string }[] | { v: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  useThemeRefresh()
  function toggle(v: string) {
    onChange(value.includes(v) ? value.filter(x => x !== v) : [...value, v])
  }
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map(opt => {
        const on = value.includes(opt.v)
        return (
          <TouchableOpacity accessibilityRole="button"
            key={opt.v}
            onPress={() => toggle(opt.v)}
            style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderCurve: "continuous", borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : colors.surfaceRaised }}
          >
            <Text style={{ color: on ? colors.primary : colors.textSecondary, fontSize: 14, fontWeight: on ? "900" : "700" }}>{opt.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

// ─── Single-select toggle pills ───────────────────────────────────────────────
export function SingleToggle({
  options, value, onChange, deselectable = true,
}: {
  options: readonly { v: string; label: string }[] | { v: string; label: string }[]
  value: string | undefined
  onChange: (v: string | undefined) => void
  deselectable?: boolean
}) {
  useThemeRefresh()
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map(opt => {
        const on = value === opt.v
        return (
          <TouchableOpacity accessibilityRole="button"
            key={opt.v}
            onPress={() => onChange(deselectable && on ? undefined : opt.v)}
            style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderCurve: "continuous", borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : colors.surfaceRaised }}
          >
            <Text style={{ color: on ? colors.primary : colors.textSecondary, fontSize: 14, fontWeight: on ? "900" : "700" }}>{opt.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

// ─── Status badge ─────────────────────────────────────────────────────────────
// Colors only — labels come from @lospor/core/case-status (shared with
// lospor-app) so they follow the active app language instead of being
// hardcoded English here.
export const STATUS_META: Record<string, { color: string }> = {
  DRAFT:                { color: colors.textMuted },
  IN_CONSULTATION:      { color: "#f59e0b" },
  AWAITING_ALLOCATION:  { color: "#14b8a6" },
  IN_PROGRESS:          { color: colors.primary },
  AWAITING_POSTOP:      { color: "#f97316" },
  AWAITING_REVIEW:      { color: "#f59e0b" },
  COMPLETE:             { color: colors.success },
  // A cancelled procedure (10.0.0).
  CANCELLED:            { color: colors.danger },
}

export function statusLabel(status: string, language: AppLanguage): string {
  return displayClinicalCode("caseStatus", status, language)
}

export function StatusBadge({ status }: { status: string }) {
  const { language } = usePreferences()
  const color = STATUS_META[status]?.color ?? colors.textMuted
  const label = statusLabel(status, language)
  return (
    <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: withAlpha(color, "20"), borderWidth: 1, borderColor: withAlpha(color, "66") }}>
      <Text style={{ color, fontSize: 12, fontWeight: "800" }}>{label}</Text>
    </View>
  )
}

// ─── ASA badge ────────────────────────────────────────────────────────────────
const ASA_COLOR: Record<string, string> = {
  I:   colors.success,
  II:  colors.primary,
  III: colors.warning,
  IV:  colors.danger,
  V:   colors.danger,
  VI:  colors.danger,
}

export function ASABadge({ asa }: { asa?: string | null }) {
  useThemeRefresh()
  if (!asa) return null
  const color = ASA_COLOR[asa] ?? colors.textMuted
  return (
    <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: withAlpha(color, "20"), borderWidth: 1, borderColor: withAlpha(color, "66") }}>
      <Text style={{ color, fontSize: 12, fontWeight: "800" }}>ASA {asa}</Text>
    </View>
  )
}

// ─── Disposition badge ────────────────────────────────────────────────────────
const DISP_COLOR: Record<string, string> = {
  WARD: colors.success,
  PACU: colors.warning,
  ICU:  colors.danger,
}

export function DispositionBadge({ disposition }: { disposition?: string | null }) {
  const { language } = usePreferences()
  if (!disposition) return null
  const color = DISP_COLOR[disposition] ?? colors.textMuted
  return (
    <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: withAlpha(color, "20"), borderWidth: 1, borderColor: withAlpha(color, "66") }}>
      <Text style={{ color, fontSize: 12, fontWeight: "800" }}>{displayClinicalCode("option:DISPOSITION", disposition, language)}</Text>
    </View>
  )
}

// ─── Chip ─────────────────────────────────────────────────────────────────────
export function Chip({ label, onRemove }: { label: string; onRemove?: () => void }) {
  useThemeRefresh()
  return (
    <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: withAlpha(colors.primary, "55"), borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, marginRight: 6, marginBottom: 6, maxWidth: "100%" }}>
      <Text style={{ flexShrink: 1, color: colors.primary, fontSize: 12, marginRight: 4, fontWeight: "700" }} numberOfLines={4}>{label}</Text>
      {onRemove && (
        <TouchableOpacity accessibilityRole="button" onPress={onRemove} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "900" }}>×</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

export function ChecklistTitle({ children }: { children: React.ReactNode }) {
  useThemeRefresh()
  return (
    <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "900", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
      {children}
    </Text>
  )
}

export function ChecklistGroup({ children }: { children: React.ReactNode }) {
  useThemeRefresh()
  return (
    <View style={{ backgroundColor: colors.surfaceRaised, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: colors.border, marginBottom: 16, overflow: "hidden" }}>
      {children}
    </View>
  )
}

export function ChecklistRow({
  label,
  checked,
  onPress,
  muted = false,
  last = false,
  hint,
}: {
  label: string
  checked: boolean
  onPress?: () => void
  muted?: boolean
  last?: boolean
  hint?: string
}) {
  useThemeRefresh()
  const content = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, opacity: muted ? 0.78 : 1 }}>
      <View style={{ width: 24, height: 24, borderRadius: 8, borderCurve: "continuous", borderWidth: 2, borderColor: checked ? colors.primary : colors.borderStrong, backgroundColor: checked ? colors.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked && <Text style={{ color: colors.background, fontSize: 14, fontWeight: "900", lineHeight: 16 }}>✓</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: muted ? colors.textMuted : colors.textSecondary, fontSize: 14, lineHeight: 19, fontWeight: checked ? "800" : "600" }}>
          {label}
        </Text>
        {hint && !checked && (
          <Text style={{ color: colors.warning, fontSize: 12, lineHeight: 14, marginTop: 2 }}>{hint}</Text>
        )}
      </View>
    </View>
  )

  if (onPress) return <TouchableOpacity accessibilityRole="button" onPress={onPress}>{content}</TouchableOpacity>
  return content
}

/**
 * A clinical question with three answers: yes, no, and nobody asked.
 *
 * ClinicalSwitchRow cannot express this — a native Switch has two positions, so
 * an untouched question looked exactly like an answered "no". That ambiguity
 * ran all the way from the form into the database column and out into the OMOP
 * export, where a researcher counting patients without a difficult airway
 * history was counting everyone nobody had asked.
 *
 * Two buttons, not three. "Not asked" is the absence of an answer rather than a
 * third claim: adding a button for it invites a tap that asserts something
 * weaker and different, and it raises a distinction (not asked vs unknown) that
 * nobody should be adjudicating mid-list at 2am. Tapping the selected side again
 * clears it, which is how a mis-tap is undone.
 *
 * `value` is deliberately `boolean | null` with no boolean overload, so every
 * call site that still coerces with `!!` fails to compile rather than silently
 * rendering an unasked question as a confident No.
 */
export function ClinicalSwitchRow({
  value,
  onValueChange,
  label,
  activeColor = colors.primary,
}: {
  value: boolean
  onValueChange: (value: boolean) => void
  label: string
  activeColor?: string
}) {
  const shade = useShade()
  return (
    // The whole row answers a tap, not only the small switch (10.18.0); a screen reader still finds one control, the switch.
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} accessible={false} onPress={() => onValueChange(!value)} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: value ? activeColor : colors.border, borderRadius: 14, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 10 }}>
      <BooleanSwitch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.borderStrong, true: withAlpha(activeColor, "66") }}
        ios_backgroundColor={colors.borderStrong}
        thumbColor={shade("#fff")}
      />
      <Text style={{ color: value ? activeColor : colors.textSecondary, fontSize: 14, fontWeight: "800", flexShrink: 1 }}>{label}</Text>
    </TouchableOpacity>
  )
}
