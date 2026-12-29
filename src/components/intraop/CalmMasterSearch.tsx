import { useMemo, useSyncExternalStore } from "react"
import { Text, TextInput, TouchableOpacity, View } from "react-native"
import { complicationDisplayLabel } from "@lospor/core/clinical-display"
import { doseEntryRefusal, notEnteredText } from "@lospor/core/dose-entry"
import { administrationRouteLabel, normalizeAdministrationRoute } from "@lospor/core/clinical-rule-vocabulary"
import { parsePressureQuery, routeRefusal } from "@lospor/core/quick-amount"
import { intraopFirstRoute } from "@lospor/core/technique-routes"
import { canonicalComplicationLabel, complicationGroupsBeyond } from "@lospor/core/complications"
import { displayClinicalCode } from "@/lib/clinical-display"
import type { CalmAddAction } from "@/lib/intraop-calm"
import { agentProposals, amountProposals, masterSearch, mistypedAmount, overLimitUnit, parseAmountQuery, settingProposals, settingRefusal, typedAmount, type MasterEntry, type MasterHit, type Proposal, type ProposalSource } from "@/lib/intraop-master-search"
import { quickPickCatalog, type QuickPick, type QuickPickCatalog } from "@/lib/intraop-quick-pick"
import { usePreferences, type ClinicalStringKey } from "@/lib/preferences-context"
import { useShade } from "@/theme/colors"

/** The panel's own actions, found by their names and the words in keywords too. */
const ACTIONS: ReadonlyArray<{ action: CalmAddAction | "shock" | "urine" | "blood"; label: ClinicalStringKey | "FGF"; color: string; keywords?: string[] }> = [
  { action: "vital", label: "trRowVitals", color: "#22c55e" },
  { action: "lab", label: "trRowLabs", color: "#14b8a6" },
  { action: "gas", label: "FGF", color: "#818cf8", keywords: ["fresh gas flow", "свеж газ", "FiO2", "O2", "oxygen", "кислород"] },
  { action: "jet", label: "jetRow", color: "#5eead4", keywords: ["jet", "джет"] },
  { action: "shock", label: "defibTitle", color: "#f59e0b", keywords: ["defibrillation", "дефибрилация", "cardioversion", "кардиоверсия", "shock", "шок"] },
  { action: "urine", label: "urineOutputLabel", color: "#a78bfa", keywords: ["urine", "diuresis", "диуреза", "урина"] },
  { action: "blood", label: "bloodLossLabel", color: "#fb7185", keywords: ["blood loss", "EBL", "кръвозагуба", "загуба на кръв"] },
]

/** Everything the search finds, named as the sheets name it, in the reader's language. */
export function masterEntries(catalog: QuickPickCatalog, language: string, tc: (key: ClinicalStringKey) => string, jetOn: boolean): MasterEntry[] {
  const group = (name: string) => displayClinicalCode("optionGroup", name, language, { label: name })
  const entries: MasterEntry[] = ACTIONS.filter(item => item.action !== "jet" || jetOn).map(item => {
    const label = item.label === "FGF" ? "FGF" : tc(item.label)
    return { kind: "action", name: label, label, group: "", color: item.color, action: item.action, keywords: item.keywords }
  })
  for (const cat of catalog.drugCats) for (const drug of cat.drugs) {
    entries.push({ kind: "drug", name: drug.name, label: displayClinicalCode("option:INTRAOP_DRUG", drug.name, language, { label: drug.name }), group: `${tc("trRowDrug")} · ${group(cat.cat)}`, color: drug.color ?? cat.color })
  }
  for (const drug of catalog.searchOnlyDrugs) {
    entries.push({ kind: "drug", name: drug.name, label: displayClinicalCode("option:INTRAOP_DRUG", drug.name, language, { label: drug.name }), group: tc("trRowDrug"), color: drug.color ?? "#3b82f6", searchOnly: true })
  }
  for (const drug of catalog.infusions) {
    entries.push({ kind: "infusion", name: drug.name, label: displayClinicalCode("option:INTRAOP_INFUSION", drug.name, language, { label: drug.name }), group: tc("trRowInfusion"), color: drug.color ?? "#a855f7" })
  }
  for (const drug of catalog.searchOnlyInfusions) {
    entries.push({ kind: "infusion", name: drug.name, label: displayClinicalCode("option:INTRAOP_INFUSION", drug.name, language, { label: drug.name }), group: tc("trRowInfusion"), color: drug.color ?? "#a855f7", searchOnly: true })
  }
  for (const fluid of catalog.fluids) {
    entries.push({ kind: "fluid", name: fluid.name, label: displayClinicalCode("option:INTRAOP_FLUID", fluid.name, language, { label: fluid.name }), group: `${tc("trRowFluid")} · ${group(fluid.cat)}`, color: fluid.color ?? "#06b6d4" })
  }
  for (const agent of catalog.agents) {
    entries.push({ kind: "agent", name: agent.name, label: displayClinicalCode("option:INHALATIONAL_AGENT", agent.name, language, { label: agent.name }), group: tc("trRowAgent"), color: agent.color ?? "#f59e0b" })
  }
  for (const cat of catalog.eventCats) {
    const complication = !!cat.isComplication
    for (const ev of cat.events) {
      const name = complication ? canonicalComplicationLabel(ev.label) : ev.label
      const label = complication ? complicationDisplayLabel(name, language)
        : ev.code ? displayClinicalCode("option:INTRAOP_EVENT", ev.code, language, { label: ev.label, labelBg: ev.labelBg ?? undefined })
          : displayClinicalCode("complication", ev.label, language, { label: ev.label })
      entries.push({ kind: "event", name, label, group: group(cat.cat), color: cat.color, complication })
    }
    if (!complication) continue
    for (const more of complicationGroupsBeyond(cat.events.map(ev => ev.label))) {
      for (const name of more.items) {
        entries.push({ kind: "event", name, label: complicationDisplayLabel(name, language), group: language === "bg" ? more.titleBg : more.title, color: "#ef4444", complication: true })
      }
    }
  }
  return entries
}

/** A result row: an item, or an item with the amount typed after it, ready for its sheet. */
export type MasterRow = { hit: MasterHit; proposal?: Proposal; /** The amount typed was refused: what its sheet says. */ notEntered?: string; /** A blood pressure typed ("120/70"). */ pressure?: { systolic: number; diastolic: number } }

/** The rows whose sheets have a box for a dose, a rate or a volume. */
const hasDoseBox = (hit: MasterHit) => hit.kind === "drug" || hit.kind === "infusion" || hit.kind === "fluid"
/** The rows that are a setting: an inhaled agent, FGF, Jet and Shock. */
const settingOf = (hit: MasterHit) => hit.kind === "agent" ? "agent" as const
  : hit.action === "gas" || hit.action === "jet" || hit.action === "shock" ? hit.action : null

/** What the library gives a found medicine or fluid: its unit, routes and rules. */
function sourceOf(hit: MasterHit, catalog: QuickPickCatalog): ProposalSource {
  if (hit.kind === "fluid") return { unit: "mL" }
  const drug = hit.kind === "drug"
  const own = drug
    ? (hit.searchOnly ? catalog.searchOnlyDrugs : catalog.drugCats.flatMap(cat => cat.drugs)).find(item => item.name === hit.name)
    : (hit.searchOnly ? catalog.searchOnlyInfusions : catalog.infusions).find(item => item.name === hit.name)
  const routes = (drug ? catalog.drugRoutes : catalog.infusionRoutes)?.[hit.name]
  // During the operation the vein comes first; a route typed beside the name wins over it.
  const first = drug && routes ? intraopFirstRoute(routes, routes[0]) : undefined
  return hit.searchOnly ? { unit: own?.unit } : {
    unit: own?.unit,
    routes: first && routes ? [first, ...routes.filter(route => route !== first)] : routes,
    profiles: (drug ? catalog.drugProfiles : catalog.infusionProfiles)?.[hit.name],
    base: (drug ? catalog.drugBase : catalog.infusionBase)?.[hit.name],
  }
}

/** The entries a typed number makes ("nor 8"): for the best-matching medicines, fluids and agents, first. */
export function proposalRows(query: string, entries: readonly MasterEntry[], catalog: QuickPickCatalog): MasterRow[] {
  const parsed = parseAmountQuery(query)
  if (!parsed) return []
  const { amount, unitHint, route } = parsed
  const hits = masterSearch(parsed.text, entries.filter(entry => entry.kind !== "event"
    && (entry.kind !== "action" || entry.action === "gas" || entry.action === "jet" || entry.action === "shock")), 6)
  return hits.flatMap(hit => {
    if (hit.action === "gas" || hit.action === "jet" || hit.action === "shock") return settingProposals(hit.action, amount).map(proposal => ({ hit, proposal }))
    if (hit.kind === "fluid" && overLimitUnit(sourceOf(hit, catalog), amount) != null) return []
    if (hit.kind === "fluid") return !unitHint || /^(ml|мл)/.test(unitHint) ? [{ hit, proposal: { amount, unit: "mL", outOfRange: false } }] : []
    if (hit.kind === "agent") return agentProposals(hit.name, amount, unitHint).map(proposal => ({ hit, proposal }))
    if (hit.kind !== "drug" && hit.kind !== "infusion") return []
    return amountProposals(hit.kind, sourceOf(hit, catalog), amount, unitHint, route).map(proposal => ({ hit, proposal }))
  })
}

/** What the row panel hands to the sheet for a row. */
export function quickPickOf({ hit, proposal, notEntered, pressure }: MasterRow): QuickPick | null {
  if (pressure) return { kind: "vital", name: hit.name, pressure }
  if (hit.kind === "action") {
    const kind = hit.action === "gas" || hit.action === "jet" || hit.action === "shock" ? hit.action : null
    if (kind && notEntered) return { kind, name: hit.name, notEntered }
    return kind && proposal ? { kind, name: hit.name, amount: proposal.amount, unit: proposal.unit, field: proposal.field } : null
  }
  return {
    kind: hit.kind, name: hit.name, searchOnly: hit.searchOnly, complication: hit.complication,
    ...(notEntered ? { notEntered } : {}),
    ...(proposal ? { amount: proposal.amount, unit: proposal.unit, route: proposal.route, concentration: proposal.concentration, entryUnit: proposal.entryUnit } : {}),
  }
}

/**
 * The search on top of the row panel (new layout): one box over everything the panel can chart. A result opens its own
 * sheet at the row's time with the item chosen (an event or complication is charted at once); the panel shows only the
 * results while something is typed.
 */
export function CalmMasterSearch({ query, onQueryChange, jetOn, onPick }: {
  query: string
  onQueryChange: (value: string) => void
  jetOn: boolean
  onPick: (row: MasterRow) => void
}) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const catalog = useSyncExternalStore(quickPickCatalog.subscribe, quickPickCatalog.get, quickPickCatalog.get)
  const entries = useMemo(() => masterEntries(catalog, language, tc, jetOn), [catalog, language, tc, jetOn])
  // A number typed after a name makes ready-made entries first; the plain results for the name follow.
  const { rows, mistyped } = useMemo<{ rows: Array<MasterRow & { refusal?: string }>; mistyped: boolean }>(() => {
    const typed = parsePressureQuery(query)
    const vitals = typed && entries.find(entry => entry.action === "vital")
    if (typed && vitals) {
      const { refused, systolic, diastolic } = typed
      const bg = language === "bg"
      const hit: MasterHit = { ...vitals, label: `${bg ? "Артериално налягане" : "Blood pressure"} ${systolic}/${diastolic}`, group: "mmHg", score: 0 }
      return { rows: [refused
        ? { hit, refusal: bg ? "Това налягане не може да се запише. Проверете двете числа." : "This pressure cannot be recorded. Check both numbers." }
        : { hit, pressure: { systolic, diastolic } }], mistyped: false }
    }
    // A slip of the finger in the number: the name is found, and no amount is guessed from the digits.
    const slip = mistypedAmount(query, entries)
    if (slip) {
      const notEntered = notEnteredText({ typed: slip.typed, reason: doseEntryRefusal({ text: "-", locale: language })!.text, locale: language })
      return { rows: masterSearch(slip.name, entries).map(hit => ({ hit, ...(hasDoseBox(hit) || settingOf(hit) ? { notEntered } : {}) })), mistyped: true }
    }
    const parsed = parseAmountQuery(query)
    const proposals = proposalRows(query, entries, catalog)
    // An entry outside the usual range goes below the others, still offered.
    const ordered = [...proposals.filter(row => !row.proposal?.outOfRange), ...proposals.filter(row => row.proposal?.outOfRange)]
    // More than a box takes: the item stays, and says why no amount comes with it.
    const refusalOf = (hit: MasterHit) => {
      const setting = settingOf(hit)
      if (!parsed || (!hasDoseBox(hit) && !setting) || proposals.some(row => row.hit.kind === hit.kind && row.hit.name === hit.name)) return undefined
      if (setting) return settingRefusal(setting, parsed.unitHint, language)
      const noRoute = hit.kind === "drug" || hit.kind === "infusion" ? routeRefusal(sourceOf(hit, catalog), parsed.route, language) : null
      if (noRoute) return noRoute
      const unit = overLimitUnit(sourceOf(hit, catalog), parsed.amount)
      return unit == null ? undefined : doseEntryRefusal({ text: typedAmount(query), unit, locale: language })?.text
    }
    return { rows: [...ordered, ...masterSearch(parsed?.text ?? query, entries).map(hit => {
      const refusal = refusalOf(hit)
      return { hit, refusal, ...(refusal ? { notEntered: notEnteredText({ typed: typedAmount(query), reason: refusal, locale: language }) } : {}) }
    })].slice(0, 24), mistyped: false }
  }, [query, entries, catalog, language])
  const route = (value?: string) => {
    const code = value ? normalizeAdministrationRoute(value) : null
    return code ? administrationRouteLabel(code, language === "bg" ? "bg" : "en") : value
  }
  return (
    <View style={{ paddingHorizontal: 14, paddingTop: 4 }}>
      <TextInput
        testID="calm-master-search"
        returnKeyType="search"
        value={query}
        onChangeText={onQueryChange}
        placeholder={tc("calmSearch")}
        placeholderTextColor={shade("#475569")}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: shade("#2A343B"), backgroundColor: shade("#171D22"), color: shade("#f8fafc"), paddingHorizontal: 14, fontSize: 15 }}
      />
      {query.trim() ? (
        <View testID="calm-master-results" style={{ marginTop: 8, borderWidth: 1, borderColor: shade("#262d3a"), borderRadius: 12, overflow: "hidden", backgroundColor: shade("#171c26") }}>
          {mistyped ? <Text testID="calm-master-numbers-only" accessibilityRole="alert" style={{ color: shade("#fbbf24"), fontSize: 13, fontWeight: "700", paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>{doseEntryRefusal({ text: "-", locale: language })?.text}</Text> : null}
          {rows.length === 0 ? <Text testID="calm-master-none" style={{ color: shade("#94a3b8"), padding: 14 }}>{tc("calmSearchNone")}</Text> : rows.map(({ hit, proposal, refusal, notEntered, pressure }) => (
            <TouchableOpacity accessibilityRole="button"
              key={`${hit.kind}:${hit.complication ? "c" : ""}:${hit.searchOnly ? "s" : ""}:${hit.name}:${proposal ? `${proposal.amount}|${proposal.unit}|${proposal.concentration}|${proposal.route}` : ""}`}
              testID={proposal ? `calm-master-dose-${hit.kind}-${hit.name}-${proposal.concentration ?? `${proposal.amount} ${proposal.unit}`}` : `calm-master-hit-${hit.kind}-${hit.name}`}
              onPress={() => onPick({ hit, proposal, notEntered, pressure })}
              style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: shade("#262d3a") }}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: shade(hit.color) }} />
              <View style={{ flex: 1, paddingVertical: 6 }}>
                <Text style={{ color: shade("#f8fafc"), fontSize: 15, fontWeight: "600" }}>
                  {hit.label}{proposal ? <Text style={{ fontWeight: "800" }}>{`  ${proposal.concentration ?? `${proposal.amount} ${proposal.unit}`}`}</Text> : null}
                </Text>
                {proposal
                  ? <Text style={{ color: shade("#94a3b8"), fontSize: 12 }}>{[hit.kind === "action" ? null : hit.kind === "drug" ? tc("trRowDrug") : hit.kind === "infusion" ? tc("trRowInfusion") : hit.kind === "fluid" ? tc("trRowFluid") : tc("trRowAgent"), route(proposal.route)].filter(Boolean).join(" · ")}</Text>
                  : hit.group ? <Text style={{ color: shade("#94a3b8"), fontSize: 12 }}>{hit.group}</Text> : null}
                {proposal?.outOfRange ? <Text testID="calm-master-out-of-range" style={{ color: shade("#fbbf24"), fontSize: 12, fontWeight: "700" }}>{tc("calmOutOfRange")}</Text> : null}
                {refusal ? <Text testID="calm-master-refused" style={{ color: shade("#fbbf24"), fontSize: 12, fontWeight: "700" }}>{refusal}</Text> : null}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  )
}
