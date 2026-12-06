import { useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import Svg, { Line, Path, Rect, Text as SvgText } from "react-native-svg"
import {
  TREND_FIGURES, TREND_SECTIONS, trendHypotension, trendValue,
  type IndicatorConfig, type IndicatorTrends, type TrendFigure, type TrendPoint, type TrendValue,
} from "@lospor/core/indicators"
import { Sheet } from "@/components/intraop/Sheet"
import type { TranslationKey } from "@/lib/preferences-context"
import { colors, withAlpha } from "@/theme/colors"

/**
 * The trends of the all-time report on the phone (10.10, as on the web): each figure a small curve with its latest
 * month; a tap opens it larger, with its middle half for a median and its value year by year. A month of fewer than
 * five cases is a gap, never a guess.
 */
type Translate = (key: TranslationKey) => string
type Series = { values: (number | null)[]; low?: (number | null)[]; high?: (number | null)[]; colour: string; name?: string }
type Detail = { title: string; series: Series[]; percent: boolean; years: { key: string; text: string }[] }

const LINE = "#3b82f6"
const BAND_COLOURS = ["#3b82f6", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4"]

export function trendText(figure: Pick<TrendFigure, "kind" | "unit">, value: TrendValue, fewer: string): string {
  if (value.value == null) return value.of === 0 ? "—" : fewer
  if (figure.kind === "share") return `${value.value} % (${value.count}/${value.of})`
  if (figure.kind === "spread") return `${value.value}${figure.unit ? ` ${figure.unit}` : ""} (${value.low}–${value.high})`
  return String(value.value)
}

function monthLabel(key: string, language: string): string {
  const [year, month] = key.split("-").map(Number)
  return new Intl.DateTimeFormat(language === "bg" ? "bg-BG" : "en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)))
}

/** A line broken where a month has no value: a gap shows as a gap. */
function linePath(values: (number | null)[], x: (index: number) => number, y: (value: number) => number): string {
  let path = "", open = false
  values.forEach((value, index) => {
    if (value == null) { open = false; return }
    path += `${open ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)} `
    open = true
  })
  return path.trim()
}

function bandPath(low: (number | null)[], high: (number | null)[], x: (index: number) => number, y: (value: number) => number): string {
  const runs: number[][] = []
  let run: number[] = []
  low.forEach((value, index) => {
    if (value != null && high[index] != null) run.push(index)
    else { if (run.length) runs.push(run); run = [] }
  })
  if (run.length) runs.push(run)
  return runs.filter(item => item.length > 1).map(item =>
    `M${item.map(index => `${x(index).toFixed(1)},${y(high[index]!).toFixed(1)}`).join(" L")} L${[...item].reverse().map(index => `${x(index).toFixed(1)},${y(low[index]!).toFixed(1)}`).join(" L")} Z`,
  ).join(" ")
}

function scale(series: Series[], percent: boolean): { min: number; max: number } {
  if (percent) return { min: 0, max: 100 }
  const all = series.flatMap(item => [...item.values, ...(item.high ?? []), ...(item.low ?? [])]).filter((value): value is number => value != null)
  if (!all.length) return { min: 0, max: 1 }
  const min = Math.min(...all), max = Math.max(...all)
  return min === max ? { min: min - 1, max: max + 1 } : { min, max }
}

function Chart({ series, percent, width, height, months, language }: { series: Series[]; percent: boolean; width: number; height: number; months?: string[]; language?: string }) {
  const pad = months ? 18 : 2
  const { min, max } = scale(series, percent)
  const count = Math.max(1, (series[0]?.values.length ?? 1) - 1)
  const x = (index: number) => pad + (index / count) * (width - pad * 2)
  // A margin above and below, so a line at 0 % or 100 % stays inside its own row.
  const y = (value: number) => (months ? 10 : 6) + (1 - (value - min) / (max - min)) * (height - (months ? 30 : 12))
  return (
    <Svg width={width} height={height}>
      {months ? (
        <>
          <Line x1={pad} x2={width - pad} y1={y(min)} y2={y(min)} stroke={withAlpha(colors.textMuted, "55")} strokeWidth={1} />
          <SvgText x={2} y={y(max) + 4} fontSize={10} fill={colors.textMuted}>{String(Math.round(max * 10) / 10)}</SvgText>
          <SvgText x={2} y={y(min) - 2} fontSize={10} fill={colors.textMuted}>{String(Math.round(min * 10) / 10)}</SvgText>
          <SvgText x={pad} y={height - 2} fontSize={10} fill={colors.textMuted}>{monthLabel(months[0], language ?? "en")}</SvgText>
          <SvgText x={width - pad} y={height - 2} fontSize={10} fill={colors.textMuted} textAnchor="end">{monthLabel(months[months.length - 1], language ?? "en")}</SvgText>
        </>
      ) : <Rect x={0} y={0} width={width} height={height} fill="transparent" />}
      {series.map((item, index) => item.low && item.high ? <Path key={`band-${index}`} d={bandPath(item.low, item.high, x, y)} fill={withAlpha(item.colour, "30")} /> : null)}
      {series.map((item, index) => <Path key={`line-${index}`} d={linePath(item.values, x, y)} stroke={item.colour} strokeWidth={months ? 2 : 1.6} fill="none" />)}
    </Svg>
  )
}

function latest(values: (number | null)[]): number | null {
  for (let index = values.length - 1; index >= 0; index -= 1) if (values[index] != null) return values[index]
  return null
}

function TrendRow({ label, series, percent, latestText, onPress, testID }: { label: string; series: Series[]; percent: boolean; latestText: string; onPress: () => void; testID: string }) {
  return (
    <TouchableOpacity testID={testID} accessibilityRole="button" onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderTopColor: withAlpha(colors.border, "66"), paddingTop: 8 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>{label}</Text>
      <Chart series={series} percent={percent} width={96} height={30} />
      <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"], minWidth: 54, textAlign: "right" }}>{latestText}</Text>
    </TouchableOpacity>
  )
}

export function IndicatorTrendsSection({ trends, config, t, language }: { trends: IndicatorTrends; config: IndicatorConfig; t: Translate; language: string }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [width, setWidth] = useState(320)
  const { months, years } = trends
  if (months.length === 0) return null
  const fewer = t("indFewer")
  const bandName = (key: string) => {
    const band = config.hypotensionBands.find(item => item.key === key)
    return band ? (language === "bg" ? band.labelBg : band.labelEn) : key
  }
  const bands = config.hypotensionBands.map(band => band.key).filter(band => months.some(point => (trendHypotension(point, band).withHypotension.of ?? 0) > 0))
  const pick = (read: (point: TrendPoint) => TrendValue) => ({
    values: months.map(point => read(point).value),
    low: months.map(point => read(point).low ?? null),
    high: months.map(point => read(point).high ?? null),
  })
  const latestText = (values: (number | null)[], kind: TrendFigure["kind"], unit?: string) => {
    const value = latest(values)
    // Never recorded in any month: a dash, not "<5".
    return value == null ? "—" : kind === "share" ? `${value} %` : `${value}${unit && kind === "spread" ? ` ${unit}` : ""}`
  }

  return (
    <View testID="indicators-trends" onLayout={event => setWidth(Math.max(240, event.nativeEvent.layout.width - 28))}
      style={{ backgroundColor: colors.surfaceRaised, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 8 }}>
      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.6 }}>{t("indTrends")}</Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{t("indTrendsNote")}</Text>
      {TREND_SECTIONS.map(section => (
        <View key={section} testID={`trends-${section}`} style={{ gap: 6, marginTop: 6 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "900" }}>{t(`indTrendSection_${section}` as TranslationKey)}</Text>
          {TREND_FIGURES.filter(figure => figure.section === section).map(figure => {
            const title = t(`indTrend_${figure.id}` as TranslationKey)
            if (figure.id === "cases") {
              const series: Series[] = [
                { values: months.map(point => point.adults), colour: BAND_COLOURS[0], name: t("indTrendAdults") },
                { values: months.map(point => point.children), colour: BAND_COLOURS[1], name: t("indTrendChildren") },
              ]
              return <TrendRow key={figure.id} testID="trend-cases" label={title} series={series} percent={false}
                latestText={latestText(months.map(point => point.cases), "count")}
                onPress={() => setDetail({ title, series, percent: false, years: years.map(year => ({ key: year.key, text: year.cases == null ? fewer : String(year.cases) })) })} />
            }
            const series: Series[] = [{ ...pick(point => trendValue(point, figure.id)), colour: LINE }]
            if (figure.kind !== "spread") { delete series[0].low; delete series[0].high }
            return <TrendRow key={figure.id} testID={`trend-${figure.id}`} label={title} series={series} percent={figure.kind === "share"}
              latestText={latestText(series[0].values, figure.kind, figure.unit)}
              onPress={() => setDetail({ title, series, percent: figure.kind === "share", years: years.map(year => ({ key: year.key, text: trendText(figure, trendValue(year, figure.id), fewer) })) })} />
          })}
          {section === "safety" && bands.length > 0 ? (
            <>
              {[["withHypotension", t("indTrendHypotension"), true], ["minutes", t("indTrendHypotensionMinutes"), false]].map(([part, title, percent]) => {
                const series: Series[] = bands.map((band, index) => ({ values: months.map(point => trendHypotension(point, band)[part as "withHypotension" | "minutes"].value), colour: BAND_COLOURS[index % BAND_COLOURS.length], name: bandName(band) }))
                return <TrendRow key={String(part)} testID={`trend-hypotension-${String(part)}`} label={String(title)} series={series} percent={percent as boolean}
                  latestText={latestText(series[0].values, percent ? "share" : "spread", "min")}
                  onPress={() => setDetail({
                    title: String(title), series, percent: percent as boolean,
                    years: years.flatMap(year => bands.map(band => ({ key: `${year.key} · ${bandName(band)}`, text: trendText(part === "minutes" ? { kind: "spread", unit: "min" } : { kind: "share" }, trendHypotension(year, band)[part as "withHypotension" | "minutes"], fewer) }))),
                  })} />
              })}
            </>
          ) : null}
        </View>
      ))}
      <Sheet visible={!!detail} onClose={() => setDetail(null)} title={detail?.title ?? ""} allowInline={false}>
        {detail ? (
          <View testID="trend-detail" style={{ gap: 12 }}>
            {detail.series.some(item => item.values.some(value => value != null))
              ? <Chart series={detail.series} percent={detail.percent} width={width} height={180} months={months.map(point => point.key)} language={language} />
              : <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: "center", paddingVertical: 24 }}>{t("indTrendNotRecorded")}</Text>}
            {detail.series.some(item => item.name) ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {detail.series.map(item => item.name ? (
                  <View key={item.name} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={{ width: 12, height: 3, backgroundColor: item.colour }} />
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{item.name}</Text>
                  </View>
                ) : null)}
              </View>
            ) : null}
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "900", textTransform: "uppercase" }}>{t("indTrendYears")}</Text>
            {detail.years.map(year => (
              <View key={year.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, borderTopWidth: 1, borderTopColor: withAlpha(colors.border, "66"), paddingTop: 6 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{year.key}</Text>
                <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{year.text}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Sheet>
    </View>
  )
}
