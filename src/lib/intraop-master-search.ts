import { catalogueNameBg, soundScore } from "@lospor/core/bulgarian-search"
import { eventSearchScore } from "@lospor/core/event-synonyms"
import { DEFIBRILLATION_MAX_J, DEFIBRILLATION_MIN_J } from "@lospor/core/defibrillation"
import { agentEntry } from "@lospor/core/agent-entry"
import { maxTypedDose, otherUnitReason } from "@lospor/core/dose-entry"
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
  action?: CalmAddAction | "shock"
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

const KIND_ORDER: Record<MasterEntry["kind"], number> = { action: 0, drug: 1, infusion: 2, fluid: 3, agent: 4, event: 5, gas: 0, jet: 0, shock: 0 }

// How a match by sound ranks beside eventSearchScore's: a name's start, a word's start, inside a word, none.
const SOUND_SCORE = [1, 2, 3, null] as const

export function masterSearch(query: string, entries: readonly MasterEntry[], limit = 20): MasterHit[] {
  if (!query.trim()) return []
  const queries = [query, ...latinQueries(query)]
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
  return hits
    .sort((a, b) => a.score - b.score
      || Number(!!a.searchOnly) - Number(!!b.searchOnly)
      || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
      || a.label.localeCompare(b.label))
    .slice(0, limit)
}

// ── a typed number: ready-made entries ("nor 8", "lido 2%", "RL 500") ─────────────────────────────────────────────────

/** The search split into its words and a trailing number, with the unit typed after it, if any. */
export function parseAmountQuery(query: string): { text: string; amount: number; unitHint: string | null } | null {
  const match = /^(.*?\S)\s*(\d+(?:[.,]\d+)?)\s*(%|[a-zа-яµμ][a-zа-яµμ/]*)?\s*$/iu.exec(query.trim())
  if (!match || !/\p{L}/u.test(match[1])) return null
  const amount = Number(match[2].replace(",", "."))
  return Number.isFinite(amount) && amount > 0 ? { text: match[1].trim(), amount, unitHint: match[3]?.toLowerCase() ?? null } : null
}

/** The units a number is typed with, in both alphabets; the beginning of one is a unit still being typed. */
const TYPED_UNITS = ["mg", "mcg", "ug", "µg", "μg", "ng", "g", "ml", "l", "iu", "u", "units", "mmol", "meq", "bar", "j", "%", "мг", "мкг", "нг", "г", "мл", "л", "ме", "ед", "единици", "ммол", "бар", "дж"]
const typedUnit = (text: string) => { const head = text.toLowerCase().split("/")[0]; return TYPED_UNITS.some(unit => unit.startsWith(head)) }

/**
 * A name found, followed by something that is meant as a number and is not one ("fent -5", "fent 1e5", "fent 10o"): the
 * name, to show it with "numbers only" and no amount, and what was typed for the number. Never read as the digits in it. Null when nothing is wrong, and for
 * a name that has digits of its own (D5W).
 */
export function mistypedAmount(query: string, entries: readonly MasterEntry[]): { name: string; typed: string } | null {
  const finds = (text: string) => masterSearch(text, entries, 1).length > 0
  const parts = /^(\D*?\p{L}\D*?)\s*([-+.,]*\d.*)$/u.exec(query.trim())
  if (!parts || finds(query)) return null
  const [, name, number] = parts
  const parsed = parseAmountQuery(query)
  // A name with digits of its own, then a proper amount ("vit b12 5").
  if (parsed && parsed.text !== name && !/[-+.,]$/.test(parsed.text) && finds(parsed.text)) return null
  const proper = /^\d+(?:[.,]\d*)?(\s*)([^\d\s.,+-]*)$/u.exec(number)
  if (proper && (proper[1] || typedUnit(proper[2]))) return null
  return finds(name) ? { name, typed: number } : null
}

/** The number of a proper entry as it was typed ("1000000000", not 1e9). */
export function typedAmount(query: string): string {
  return /(\d+(?:[.,]\d+)?)\D*$/.exec(query.trim())?.[1] ?? ""
}

/** The unit in which this amount is more than a box takes, when that is why the medicine offers none; else null. */
export function overLimitUnit(source: ProposalSource, amount: number): string | null {
  const units = [...(source.routes ?? Object.keys(source.profiles ?? {})).map(route => source.profiles?.[route]?.unit), source.base?.unit, source.unit]
  const unit = units.find(value => !!value) ?? ""
  return amount > maxTypedDose(unit) ? unit : null
}

export type ProposalProfile = { unit: string; min: number; max: number; concentrationOptions?: readonly string[] }

/** One medicine's ways of being given, as the sheets offer them: each route with its rules, in the library's order. */
export type ProposalSource = {
  unit?: string
  routes?: readonly string[]
  profiles?: Readonly<Record<string, ProposalProfile>>
  base?: ProposalProfile
}

export type Proposal = {
  amount?: number
  unit: string
  route?: string
  concentration?: string
  entryUnit?: string
  /** For the gas, jet and shock sheets: which setting. */
  field?: SettingField
  /** Outside the range the library sets for this route. */
  outOfRange: boolean
}

const PUMP = "mL/hr"
const norm = (unit: string) => unit.toLowerCase().replace(/\s+/g, "").replace(/hour$/, "hr").replace(/\/h$/, "/hr")
const percent = (value: string) => value.replace(/\s+/g, "").replace(",", ".")

/**
 * The entries a number makes for one medicine: the amount in each unit it is given in (the first route of each unit), a
 * strength where the library lists that %, and for an infusion the pump rate in mL/hr too. Nothing is invented: a unit
 * or strength the library does not give this medicine is not offered. A unit typed after the number keeps only the
 * entries in that unit.
 */
export function amountProposals(kind: "drug" | "infusion", source: ProposalSource, amount: number, unitHint: string | null): Proposal[] {
  const routes = source.routes?.length ? source.routes : Object.keys(source.profiles ?? {})
  const ways = (routes.length ? routes : [undefined]).map(route => {
    const profile = (route ? source.profiles?.[route] : undefined) ?? source.base
    return { route, profile, unit: profile?.unit ?? source.unit ?? "" }
  }).filter(way => way.unit)
  const out: Proposal[] = []
  const units = new Set<string>()
  const wantsPercent = unitHint === "%"
  for (const way of ways) {
    const range = way.profile
    const outOfRange = !!range && range.max > 0 && (amount < range.min || amount > range.max)
    if (!wantsPercent && !units.has(norm(way.unit)) && amount <= maxTypedDose(way.unit)) {
      units.add(norm(way.unit))
      out.push({ amount, unit: way.unit, route: way.route, outOfRange })
    }
    const strength = way.profile?.concentrationOptions?.find(option => percent(option) === `${amount}%`)
    if (strength && !out.some(item => item.concentration === strength)) {
      out.push({ unit: "%", route: way.route, concentration: strength, outOfRange: false })
    }
  }
  // The pump rate on the first route, unless that route is already charted in mL/hr (an epidural, say).
  if (kind === "infusion" && amount <= maxTypedDose(PUMP) && !wantsPercent && ways[0] && norm(ways[0].unit) !== norm(PUMP)) {
    out.push({ amount, unit: PUMP, route: ways[0]?.route, entryUnit: PUMP, outOfRange: false })
  }
  if (!unitHint || wantsPercent) return out
  const hint = norm(unitHint).replace(/^мл/, "ml").replace(/^мг/, "mg").replace(/^мкг/, "mcg")
  return out.filter(item => norm(item.unit).startsWith(hint))
}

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
