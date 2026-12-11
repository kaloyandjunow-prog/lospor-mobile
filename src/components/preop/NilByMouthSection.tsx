import { useMemo } from "react"
import { Pressable, Text, View } from "react-native"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import {
  ASPIRATION_RISK_LABELS,
  ASPIRATION_RISK_TICKS,
  fastedFromTimes,
  fastingCategoriesFor,
  fastingCategoryLabel,
  fastingOrderText,
  fastingPolicyFor,
  fullStomachReasons,
  lastIntakeInstant,
  suggestedAspirationRisks,
  type FastingAssignment,
  type FastingCategory,
  type FastingIntake,
  type FastingPopulation,
} from "@lospor/core/fasting"
import { localTimeOf, resolvedTimeZone } from "@lospor/core/intraop-time"
import { TimeWheelField } from "@/components/TimeWheel"
import { PediatricFastingFields } from "@/components/preop/PediatricPreopSections"
import { PEDIATRIC_PREOP_LABELS } from "@/components/preop/pediatric-preop-labels"
import { CELL_MENU_COPY } from "@/lib/intraop-cell-menu-copy"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { colors, withAlpha } from "@/theme/colors"

/**
 * Nil by mouth (10.14.0), both populations, as on the web. A planned case gets
 * the order: hours before surgery per intake. An emergency gets a record
 * instead: the last intake of each kind, or that nobody knows, and from when
 * the patient counts as fasted. Both have the aspiration-risk ticks and, with
 * any reason on record, the full-stomach warning.
 */
export function NilByMouthSection({ control, setValue, language, population, hospitalHours }: {
  control: Control<PreopFormInput>
  setValue: UseFormSetValue<PreopFormInput>
  language: "en" | "bg"
  population: FastingPopulation
  hospitalHours?: Partial<Record<string, number>>
}) {
  const labels = PEDIATRIC_PREOP_LABELS[language]
  const policy = useMemo(() => fastingPolicyFor(population, hospitalHours), [population, hospitalHours])
  const [emergency, intakes, unknown, risks, assignments, diagnoses, comorbidities, medications, answers] = useWatch({
    control,
    name: ["emergencySurgery", "fastingIntake", "fastingIntakeUnknown", "aspirationRiskFactors",
      population === "PEDIATRIC" ? "pediatricFasting" : "adultFasting", "diagnoses", "comorbidities", "currentMedications", "preopAnswers"],
  })
  const zone = useMemo(() => resolvedTimeZone() ?? "UTC", [])
  const suggested = useMemo(() => new Set(suggestedAspirationRisks({
    diagnoses: diagnoses as never,
    comorbidities: comorbidities as never,
    medications: medications as never,
    pregnant: ((answers ?? []) as { stableKey?: string; state?: string }[]).some(answer => answer.stableKey === "A13_PREGNANCY" && answer.state === "YES"),
  })), [diagnoses, comorbidities, medications, answers])
  const ticked = new Set(risks ?? [])
  const reasons = fullStomachReasons({ emergency: emergency === true, intakeUnknown: unknown === true, risks: risks ?? [] })
  const rows = (intakes ?? []) as FastingIntake[]
  const byCategory = new Map(rows.map(row => [row.category, row]))
  const fasted = fastedFromTimes(rows, policy, zone)
  const orderText = fastingOrderText((assignments ?? []) as FastingAssignment[], language)
  const copy = CELL_MENU_COPY[language]
  const wheelLabels = { ...copy.wheel, cancel: copy.cancel, confirm: copy.confirm }
  const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "")

  function setIntake(category: FastingCategory, hhmm: string) {
    const others = rows.filter(row => row.category !== category)
    const lastAt = hhmm ? lastIntakeInstant(hhmm, new Date(), zone) : null
    setValue("fastingIntake", lastAt ? [...others, { category, lastAt }] : others, { shouldDirty: true })
    if (lastAt && unknown) setValue("fastingIntakeUnknown", null, { shouldDirty: true })
  }
  function toggleRisk(key: string) {
    const next = ticked.has(key) ? [...ticked].filter(item => item !== key) : [...ticked, key]
    setValue("aspirationRiskFactors", ASPIRATION_RISK_TICKS.map(item => item.key).filter(item => next.includes(item)), { shouldDirty: true })
  }
  const box = (on: boolean) => ({ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? colors.primary : colors.textMuted, backgroundColor: on ? colors.primary : "transparent" })

  return (
    <View style={{ gap: 14 }} testID="nil-by-mouth">
      {emergency ? (
        <View style={{ gap: 10 }} testID="fasting-intake">
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>{labels.emergencyHint}</Text>
          {fastingCategoriesFor(population).map(category => {
            const row = byCategory.get(category)
            return (
              <View key={category} style={{ gap: 4, opacity: unknown ? 0.4 : 1 }} pointerEvents={unknown ? "none" : "auto"} testID={`intake-${category}`}>
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "800" }}>{fastingCategoryLabel(category, language)} · {labels.lastIntake}</Text>
                <TimeWheelField testID={`intake-${category}-time`} value={row ? localTimeOf(new Date(row.lastAt), zone) ?? "" : ""} placeholder="--:--" labels={wheelLabels} onCommit={hhmm => setIntake(category, hhmm)} />
              </View>
            )
          })}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: unknown === true }} testID="intake-unknown"
            onPress={() => {
              setValue("fastingIntakeUnknown", unknown ? null : true, { shouldDirty: true })
              if (!unknown) setValue("fastingIntake", [], { shouldDirty: true })
            }}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
            <View style={box(unknown === true)} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "800" }}>{labels.intakeUnknown}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{labels.intakeUnknownHint}</Text>
            </View>
          </Pressable>
          {fasted.length > 0 ? (
            <View style={{ gap: 2 }} testID="fasted-from">
              {fasted.map(row => (
                <Text key={row.category} style={{ color: colors.textPrimary, fontSize: 13 }}>
                  {fill(labels.fastedFrom, { category: fastingCategoryLabel(row.category, language), last: row.lastClock, fasted: row.fastedClock })}{row.nextDay ? ` (${labels.nextDay})` : ""}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <PediatricFastingFields control={control} setValue={setValue} language={language} policy={policy} />
          {orderText ? <Text style={{ color: colors.textMuted, fontSize: 12 }} testID="fasting-ward-preview">{labels.wardPreview} <Text style={{ color: colors.textPrimary, fontWeight: "800" }}>{orderText}</Text></Text> : null}
        </View>
      )}

      <View style={{ gap: 4 }} testID="aspiration-risks">
        <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "900" }}>{labels.risksTitle}</Text>
        {ASPIRATION_RISK_TICKS.map(item => {
          const on = ticked.has(item.key)
          return (
            <Pressable key={item.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} testID={`risk-${item.key}`} onPress={() => toggleRisk(item.key)}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
              <View style={box(on)} />
              <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 14 }}>{language === "bg" ? item.labelBg : item.labelEn}</Text>
              {suggested.has(item.key) && !on ? (
                <Text testID={`risk-${item.key}-suggested`} style={{ color: colors.warning, backgroundColor: withAlpha(colors.warning, "26"), fontSize: 12, fontWeight: "800", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: "hidden" }}>{labels.suggested}</Text>
              ) : null}
            </Pressable>
          )
        })}
      </View>

      {reasons.length > 0 ? (
        <View accessibilityRole="alert" testID="full-stomach" style={{ borderWidth: 2, borderColor: colors.danger, backgroundColor: withAlpha(colors.danger, "1F"), borderRadius: 10, padding: 10, gap: 2 }}>
          <Text style={{ color: colors.danger, fontSize: 15, fontWeight: "900" }}>{labels.fullStomach}</Text>
          <Text style={{ color: colors.danger, fontSize: 12 }}>{fill(labels.because, { reasons: reasons.map(key => ASPIRATION_RISK_LABELS[key][language]).join(", ") })}</Text>
        </View>
      ) : null}
    </View>
  )
}
