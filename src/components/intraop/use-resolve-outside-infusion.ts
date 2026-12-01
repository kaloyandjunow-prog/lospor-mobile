import { useEffect, useRef } from "react"

import type { DrugFormulation } from "@/lib/intraop-log-event"
import type { PediatricInfusionAvailability } from "@/lib/pediatric-infusion-routes"
import type { InfusionRuleSelection } from "@/lib/use-infusion-entry"
import type { ActiveInfProfile, InfusionOption } from "@/components/intraop/infusion-sheet-helpers"

/**
 * A drug put into the infusion sheet from outside the picker (a card row such as "Switch to TIVA") arrives with its rate but
 * not its route, rule, strength or formulation, which the picker sets when a drug is chosen. Without the rule a child's Start
 * stays grey with everything filled in. They are resolved here once for that drug, keeping the rate that came with it.
 */
export function useResolveOutsideInfusion({
  visible, infDrug, infRoute, infRate, infRule, infConcentration, infFormulation, pediatricMode, searchOnly, enabled,
  availabilityFor, profileFor, autofillRate, routes, set,
}: {
  visible: boolean
  infDrug: InfusionOption | null
  infRoute?: string
  infRate: string
  infRule?: InfusionRuleSelection
  infConcentration?: string
  infFormulation?: DrugFormulation
  pediatricMode?: boolean
  searchOnly: boolean
  enabled: boolean
  availabilityFor: (name: string) => PediatricInfusionAvailability | undefined
  profileFor: (name: string, route?: string) => ActiveInfProfile | undefined
  autofillRate: (name: string, profile?: ActiveInfProfile) => string
  routes: Record<string, string[]>
  set: {
    setInfRoute?: (value: string) => void
    setInfDrug: (drug: InfusionOption | null) => void
    setInfRate: (value: string) => void
    setInfConcentration?: (value: string | undefined) => void
    setInfFormulation?: (value: DrugFormulation | undefined) => void
    setInfRule?: (value: InfusionRuleSelection | undefined) => void
  }
}): void {
  // The newest of everything, read when the drug changes: the effect runs for a drug, not for every keystroke of a rate.
  const latest = useRef({ infDrug, infRoute, infRate, infRule, infConcentration, infFormulation, pediatricMode, searchOnly, enabled, availabilityFor, profileFor, autofillRate, routes, set })
  useEffect(() => { latest.current = { infDrug, infRoute, infRate, infRule, infConcentration, infFormulation, pediatricMode, searchOnly, enabled, availabilityFor, profileFor, autofillRate, routes, set } })
  const resolvedFor = useRef<string | null>(null)
  const drugName = infDrug?.name ?? null
  useEffect(() => {
    if (!visible) { resolvedFor.current = null; return }
    const now = latest.current
    const drug = now.infDrug
    if (!drug || drugName === null || now.searchOnly || !now.enabled) return
    if (resolvedFor.current === drugName) return
    resolvedFor.current = drugName
    if (now.infRoute && (!now.pediatricMode || now.infRule)) return
    const available = now.availabilityFor(drugName)
    if (available?.conflict) return
    const route = now.infRoute || (available ? available.defaultRoute : now.profileFor(drugName)?.route ?? now.routes[drugName]?.[0])
    const profile = now.profileFor(drugName, route)
    if (!profile) return
    now.set.setInfRoute?.(route ?? "")
    if (profile.unit && profile.unit !== drug.unit) now.set.setInfDrug({ ...drug, unit: profile.unit })
    if (!now.infRate) now.set.setInfRate(now.autofillRate(drugName, profile))
    if (!now.infConcentration) now.set.setInfConcentration?.(profile.suggestedConcentration)
    if (!now.infFormulation) now.set.setInfFormulation?.(profile.formulation)
    now.set.setInfRule?.(profile.rule)
  }, [visible, drugName])
}
