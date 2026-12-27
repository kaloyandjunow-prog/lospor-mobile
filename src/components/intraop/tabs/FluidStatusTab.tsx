import { View, Text } from "react-native"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { ClinicalNumberInput } from "@/components/ClinicalNumberInput"
import { ValueCheck } from "@/components/ValueCheck"
import { useShade } from "@/theme/shade"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import { FluidTotalsEditor } from "@/components/intraop/FluidTotalsEditor"
import { FluidStatusHybrid } from "@/components/intraop/tabs/FluidStatusHybrid"
import { useIntraopHeaderScroll } from "../IntraopHeaderCollapse"
import { OverflowCueScrollView } from "../OverflowCueScrollView"

export type FluidStatusTotalRow = {
  name: string
  total: number
  unit: string
  /** A volume's strength: 2 mL of 0.5% and 2 mL of 0.25% are two rows. */
  concentration?: string
  count?: number
  mgTotal?: number | null
  weightUsed?: number | null
  /** The total as shown, when it says more than number and unit (infusions). */
  display?: string
}

/**
 * What has gone in, what has come out, and what was lost.
 *
 * The totals are projections of the timetable, computed by the same Core
 * functions the web form uses and with the same arguments — the institution's
 * configured infusion weight basis, and delivered volume rather than the stored
 * `volume` string, which is only written when a fluid stops. An earlier version
 * of this comment claimed the two surfaces could not drift while the tab was in
 * fact summing that stale field, so a running crystalloid read as 0 mL here and
 * correctly on web. Calling "a Core function" is not sufficient; it has to be
 * the same one, with the same inputs.
 *
 * Urine, blood loss and the blood products note are the figures only the
 * anaesthetist can state, and are the only editable controls here.
 */
export type FluidStatusTabProps = {
  infusionTotals: FluidStatusTotalRow[]
  bolusTotals: FluidStatusTotalRow[]
  weightNote: string | null
  crystalloidsMl: number | null
  colloidsMl: number | null
  bloodMl: number | null
  /** Millilitres through drug infusions with a known pump rate (2026-10-18). */
  infusionsMl?: number | null
  /** Each fluid given, with its calculated total and the one entered by hand. */
  fluidRows?: readonly FluidProductTotal[]
  onSetFluidTotal?: (row: FluidProductTotal, volumeMl: number | null) => void
  urinaryCatheter: boolean
  // Both are persisted when the tab is left, the same way premedication is,
  // so there is no save control here.
  urineMl: number | null
  setUrineMl: (value: number | null) => void
  bloodLossMl: number | null
  setBloodLossMl: (value: number | null) => void
  tc: (key: ClinicalStringKey) => string
  /** Part of the totals is not yet on the server: shown with "≈"; the numbers are unchanged. */
  provisional?: boolean
  /** Smart is the hybrid summary; legacy preserves the original tab. */
  screen?: "smart" | "legacy"
}

export function FluidStatusTab(props: FluidStatusTabProps) {
  if (props.screen !== "legacy") return <FluidStatusHybrid {...props} />
  return <LegacyFluidStatusTab {...props} />
}

function LegacyFluidStatusTab({
  infusionTotals, bolusTotals, weightNote,
  crystalloidsMl, colloidsMl, bloodMl, infusionsMl = null,
  urinaryCatheter,
  urineMl, setUrineMl,
  bloodLossMl, setBloodLossMl,
  tc, fluidRows = [], onSetFluidTotal,
  provisional = false,
}: FluidStatusTabProps) {
  const shade = useShade()
  const { onScroll, scrollEventThrottle } = useIntraopHeaderScroll()
  const given: { label: string; value: number | null; color: string }[] = [
    { label: tc("crystalloidsLabel"), value: crystalloidsMl, color: shade("#22d3ee") },
    { label: tc("colloidsLabel"),     value: colloidsMl,     color: shade("#a78bfa") },
    { label: tc("bloodProductsLabel"), value: bloodMl,       color: shade("#fb7185") },
    { label: tc("drugInfusionsLabel"), value: infusionsMl,   color: shade("#a855f7") },
    { label: tc("totalInLabel"), value: [crystalloidsMl, colloidsMl, bloodMl, infusionsMl].every(value => value == null)
      ? null : [crystalloidsMl, colloidsMl, bloodMl, infusionsMl].reduce<number>((sum, value) => sum + (value ?? 0), 0), color: shade("#e2e8f0") },
  ]

  return (
    <OverflowCueScrollView style={{ flex:1 }} scrollViewStyle={{ flex:1 }} contentContainerStyle={{ padding:16, paddingBottom:40 }} onScroll={onScroll} scrollEventThrottle={scrollEventThrottle}>
      {infusionTotals.length > 0 && (
        <View style={{ marginBottom:24 }}>
          <SectionLabel>{provisional ? "≈ " : ""}{tc("infusionTotalsLabel")}</SectionLabel>
          {infusionTotals.map(row => (
            <TotalRow key={`${row.name}-${row.unit}`} row={row} />
          ))}
          {weightNote && (
            <Text style={{ color:shade("#475569"), fontSize:12, fontStyle:"italic", marginTop:6 }}>{weightNote}</Text>
          )}
        </View>
      )}

      {bolusTotals.length > 0 && (
        <View style={{ marginBottom:24 }}>
          <SectionLabel>{provisional ? "≈ " : ""}{tc("bolusTotalsLabel")}</SectionLabel>
          {bolusTotals.map(row => (
            <TotalRow key={`${row.name}-${row.unit}-${row.concentration ?? ""}`} row={row.concentration ? { ...row, name: `${row.name} ${row.concentration}` } : row} />
          ))}
        </View>
      )}

      <View style={{ marginBottom:24 }}>
        <SectionLabel>{tc("fluidBalanceLabel")}</SectionLabel>
        <View style={{ flexDirection:"row", flexWrap:"wrap", gap:8 }}>
          {given.map(({ label, value, color }) => (
            <View key={label} style={{
              flexGrow:1, flexBasis:"30%", paddingVertical:10, paddingHorizontal:12, borderRadius:10,
              backgroundColor:shade("#0f1621"), borderWidth:1, borderColor:shade("#1e2d40"),
            }}>
              {/* A projected total that is genuinely zero reads as 0; one that
                  was never recorded reads as a dash. */}
              <Text style={{ color, fontSize:20, fontWeight:"800" }}>{value ?? "—"}</Text>
              <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"600", marginTop:2 }}>{label}</Text>
            </View>
          ))}
        </View>
        <FluidTotalsEditor rows={fluidRows} onSet={onSetFluidTotal} />
      </View>

      {/* Only offered once a urinary catheter is recorded in monitoring, which
          is what web does: without one there is no measured output to enter. */}
      {urinaryCatheter && (
        <View style={{ marginBottom:24 }}>
          <SectionLabel>{tc("urineOutputLabel")}</SectionLabel>
          <ClinicalNumberInput
            value={urineMl}
            onChange={value => setUrineMl(value ?? null)}
            unit="mL" min={0} max={20000} step={50}
            quickValues={[100, 250, 500, 1000]}
          />
          <ValueCheck field="urineMl" value={urineMl} />
        </View>
      )}

      <View>
        <SectionLabel>{tc("bloodLossLabel")}</SectionLabel>
        {/* The stepper hands back `undefined` when the field is emptied. It is
            coalesced to null here so the clear reaches the server instead of
            being dropped from the patch as an unmentioned key. */}
        <ClinicalNumberInput
          value={bloodLossMl}
          onChange={value => setBloodLossMl(value ?? null)}
          unit="mL" min={0} max={20000} step={50}
          quickValues={[100, 250, 500, 1000]}
        />
        <ValueCheck field="bloodLossMl" value={bloodLossMl} />
        <Text style={{ color:shade("#475569"), fontSize:12, fontStyle:"italic", marginTop:8 }}>
          {tc("bloodLossOptionalHint")}
        </Text>
      </View>

    </OverflowCueScrollView>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  const shade = useShade()
  return (
    <Text style={{
      color:shade("#64748b"), fontSize:12, fontWeight:"700", textTransform:"uppercase",
      letterSpacing:0.8, marginBottom:10,
    }}>{children}</Text>
  )
}

function TotalRow({ row }: { row: FluidStatusTotalRow }) {
  const shade = useShade()
  return (
    <View style={{
      flexDirection:"row", alignItems:"center", justifyContent:"space-between",
      paddingVertical:8, borderBottomWidth:1, borderBottomColor:shade("#16202e"),
    }}>
      <Text style={{ color:shade("#cbd5e1"), fontSize:13, fontWeight:"600", flex:1 }} numberOfLines={1}>
        {row.name}
        {row.count != null && row.count > 1 && (
          <Text style={{ color:shade("#475569"), fontSize:12, fontWeight:"500" }}>{`  ×${row.count}`}</Text>
        )}
      </Text>
      <Text style={{ color:shade("#93c5fd"), fontSize:13, fontWeight:"700", fontVariant:["tabular-nums"] }}>
        {row.display ?? `${row.total} ${row.unit}`}{row.weightUsed != null ? " †" : ""}
        {row.mgTotal != null && (
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"500" }}>{`  (${row.mgTotal} mg)`}</Text>
        )}
      </Text>
    </View>
  )
}
