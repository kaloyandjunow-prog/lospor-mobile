import { catalogueNameBg, soundScore } from "@lospor/core/bulgarian-search"
import { eventSearchScore, foldSearchText } from "@lospor/core/event-synonyms"
import { DEFIBRILLATION_MAX_J, DEFIBRILLATION_MIN_J } from "@lospor/core/defibrillation"
import { agentEntry } from "@lospor/core/agent-entry"
import { otherUnitReason } from "@lospor/core/dose-entry"
import {
  amountProposals, mistypedAmount as mistypedAmountOf, overLimitUnit, parseAmountQuery, typedAmount,
  type AmountProposal, type ProposalProfile, type ProposalSource,
} from "@lospor/core/quick-amount"
import { FIO2, FRESH_GAS_FLOW, JET_VENTILATION } from "@lospor/core/gas-ranges"
import type { CalmAddAction } from "@/lib/intraop-calm"
import type { QuickPickKind, SettingField } from "@/lib/intraop-quick-pick"

/**
 * One search over everything the row panel can chart (new layout): drugs, infusions, fluids, inhalational agents, events,
 * complications, and the panel's own actions (vitals, labs, FGF, jet). Each entry is matched by its catalogue name, the
 * name as shown and, for events, the words colleagues use (Core's event-synonyms), best match first.
 */
export type MasterEntry = {
  kind: QuickPickKind | "action"
  /** The catalogue name, or the action. */
  name: string
  /** The name as shown. */
  label: string
  /** What it is: the category or the sheet. */
  group: string
  color: string
  /** Other words it is found by (an action's: "O2", "кислород" for FGF). */
  keywords?: readonly string[]
  action?: CalmAddAction | "shock" | "urine" | "blood"
  searchOnly?: boolean
  complication?: boolean
}

export type MasterHit = MasterEntry & { score: number }

// Bulgarian letters as Latin, so "нор" or "фент" finds a medicine named in Latin script. "к" is tried as both k and c
// (кетамин, рокурониум).
const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht", ъ: "a", ь: "y", ю: "yu", я: "ya",
}
export function latinQueries(query: string): string[] {
  const lower = query.toLowerCase()
  if (!/[а-я]/.test(lower)) return []
  const latin = [...lower].map(letter => LATIN[letter] ?? letter).join("")
  return latin.includes("k") ? [latin, latin.replace(/k/g, "c")] : [latin]
}

const KIND_ORDER: Record<MasterEntry["kind"], number> = { action: 0, drug: 1, infusion: 2, fluid: 3, agent: 4, event: 5, gas: 0, jet: 0, shock: 0, vital: 0 }

// How a match by sound ranks beside eventSearchScore's: a name's start, a word's start, inside a word, none.
const SOUND_SCORE = [1, 2, 3, null] as const

/** A word of the query's length or more says a name; fewer letters may be an abbreviation colleagues use ("PE", "VF"). */
const NAME_LETTERS = 4

export function masterSearch(query: string, entries: readonly MasterEntry[], limit = 20): MasterHit[] {
  if (!query.trim()) return []
  const queries = [query, ...latinQueries(query)]
  const word = foldSearchText(query)
  const seen = new Set<string>()
  const hits: MasterHit[] = []
  for (const entry of entries) {
    const key = `${entry.kind}:${entry.complication ? "c" : ""}:${entry.name}`
    if (seen.has(key)) continue
    // A medicine is found by its Bulgarian name too, whichever language names are shown in (10.18.0).
    const medicine = entry.kind === "drug" || entry.kind === "infusion" || entry.kind === "fluid" || entry.kind === "agent"
    const bg = medicine ? catalogueNameBg(entry.name) : undefined
    const scores = [
      ...queries.map(text => eventSearchScore(text, entry.name, [entry.label, ...(bg ? [bg] : []), ...(entry.keywords ?? [])])),
      medicine ? SOUND_SCORE[soundScore(query, entry.name) ?? 3] : null,
    ].filter((value): value is number => value != null)
    if (scores.length === 0) continue
    const score = Math.min(...scores)
    seen.add(key)
    hits.push({ ...entry, score })
  }
  // "инсулин" is the medicine first, not the hyperglycaemia it is one of the words for: a tap on that charts a complication.
  const named = (hit: MasterHit) => [hit.name, hit.label].some(name => foldSearchText(name).split(" ").some(part => part.startsWith(word)))
  const medicineNamed = word.length >= NAME_LETTERS && hits.some(hit => hit.score <= 2 && hit.kind !== "event" && hit.kind !== "action")
  const byOtherWord = (hit: MasterHit) => Number(medicineNamed && hit.kind === "event" && !named(hit))
  return hits
    .sort((a, b) => byOtherWord(a) - byOtherWord(b)
      || a.score - b.score
      || Number(!!a.searchOnly) - Number(!!b.searchOnly)
      || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
      || a.label.localeCompare(b.label))
    .slice(0, limit)
}

// ── a typed number: ready-made entries ("nor 8", "lido 2%", "RL 500") ─────────────────────────────────────────────────

// The reading of a typed number and the entries it makes for a medicine are Core's, shared with the web's menus.
export { amountProposals, overLimitUnit, parseAmountQuery, typedAmount }
export type { ProposalProfile, ProposalSource }

/** An entry a typed number makes; for the gas, jet and shock sheets, with the setting it is. */
export type Proposal = AmountProposal & { field?: SettingField }

/** A name found, followed by something meant as a number that is not one: see Core. */
export const mistypedAmount = (query: string, entries: readonly MasterEntry[]) =>
  mistypedAmountOf(query, text => masterSearch(text, entries, 1).length > 0)

/** The most an inhaled agent's box takes: a percent. Above the agent's own range it is offered with the usual warning. */
const AGENT_TYPED_MAX = 100

/** A number after an inhaled agent, in percent; nothing for another unit or more than 100 %. */
export function agentProposals(name: string, amount: number, unitHint: string | null): Proposal[] {
  if ((unitHint && unitHint !== "%") || amount > AGENT_TYPED_MAX) return []
  return [{ amount, unit: "%", outOfRange: amount > agentEntry(name).max }]
}

/** Why an inhaled agent, FGF, Jet or Shock offers nothing for the number typed: what it does take. */
export function settingRefusal(kind: "agent" | "gas" | "jet" | "shock", unitHint: string | null, locale: string): string {
  const bg = locale === "bg"
  const { pressure, rate } = JET_VENTILATION
  switch (kind) {
    case "agent": return unitHint && unitHint !== "%" ? otherUnitReason({ unit: "%", locale }) : bg ? `Най-много може да се въведе ${AGENT_TYPED_MAX}%.` : `The most that can be entered is ${AGENT_TYPED_MAX}%.`
    case "gas": return bg
      ? `Потокът е най-много ${FRESH_GAS_FLOW.typedMax} L/min, а FiO₂ е от ${FIO2.min} до ${FIO2.max}%.`
      : `The flow is at most ${FRESH_GAS_FLOW.typedMax} L/min, and FiO₂ is ${FIO2.min} to ${FIO2.max}%.`
    case "jet": return bg
      ? `Налягането е най-много ${pressure.typedMax} bar, честотата е цяло число от ${JET_RATE_FROM} до ${rate.typedMax}/min, а FiO₂ е от ${FIO2.min} до ${FIO2.max}%.`
      : `The pressure is at most ${pressure.typedMax} bar, the rate a whole number from ${JET_RATE_FROM} to ${rate.typedMax}/min, and FiO₂ ${FIO2.min} to ${FIO2.max}%.`
    case "shock": return bg
      ? `Енергията е цяло число от ${DEFIBRILLATION_MIN_J} до ${DEFIBRILLATION_MAX_J} J.`
      : `The energy is a whole number from ${DEFIBRILLATION_MIN_J} to ${DEFIBRILLATION_MAX_J} J.`
  }
}

/** Below this a number after Jet is a pressure, not a rate. */
const JET_RATE_FROM = 10

/**
 * A number after FGF, Jet or Shock: the settings it can be, within the ranges the sheets accept (Core's gas-ranges and
 * defibrillation). FGF: a flow in L/min, and 21-100 also as FiO2. Jet: up to 6 a driving pressure in bar, 10-600 a rate
 * per minute, and 21-100 also FiO2. Shock: an energy in joules. A number no setting accepts offers nothing.
 */
export function settingProposals(action: "gas" | "jet" | "shock", amount: number): Proposal[] {
  const out: Proposal[] = []
  const fio2 = () => { if (amount >= FIO2.min && amount <= FIO2.max) out.push({ amount, unit: "% FiO2", field: "fio2", outOfRange: false }) }
  if (action === "gas") {
    if (amount <= FRESH_GAS_FLOW.typedMax) out.push({ amount, unit: FRESH_GAS_FLOW.unit, field: "fgf", outOfRange: amount > FRESH_GAS_FLOW.sliderMax })
    fio2()
  } else if (action === "jet") {
    if (amount <= JET_VENTILATION.pressure.typedMax) out.push({ amount, unit: JET_VENTILATION.pressure.unit, field: "pressure", outOfRange: amount > JET_VENTILATION.pressure.sliderMax })
    if (Number.isInteger(amount) && amount >= JET_RATE_FROM && amount <= JET_VENTILATION.rate.typedMax) out.push({ amount, unit: JET_VENTILATION.rate.unit, field: "rate", outOfRange: false })
    fio2()
  } else if (Number.isInteger(amount) && amount >= DEFIBRILLATION_MIN_J && amount <= DEFIBRILLATION_MAX_J) {
    out.push({ amount, unit: "J", field: "energy", outOfRange: false })
  }
  return out
}
