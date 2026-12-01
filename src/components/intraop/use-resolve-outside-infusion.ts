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
  const resolvedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!visible) { resolvedFor.current = null; return }
    if (!infDrug || searchOnly || !enabled) return
    if (resolvedFor.current === infDrug.name) return
    resolvedFor.current = infDrug.name
    if (infRoute && (!pediatricMode || infRule)) return
    const available = availabilityFor(infDrug.name)
    if (available?.conflict) return
    const route = infRoute || (available ? available.defaultRoute : profileFor(infDrug.name)?.route ?? routes[infDrug.name]?.[0])
    const profile = profileFor(infDrug.name, route)
    if (!profile) return
    set.setInfRoute?.(route ?? "")
    if (profile.unit && profile.unit !== infDrug.unit) set.setInfDrug({ ...infDrug, unit: profile.unit })
    if (!infRate) set.setInfRate(autofillRate(infDrug.name, profile))
    if (!infConcentration) set.setInfConcentration?.(profile.suggestedConcentration)
    if (!infFormulation) set.setInfFormulation?.(profile.formulation)
    set.setInfRule?.(profile.rule)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, infDrug?.name])
}
