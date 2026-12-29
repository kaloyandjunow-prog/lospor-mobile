import { intraopFirstRoute } from "@lospor/core/technique-routes"

/** The route a medicine opens on during the operation: the vein, where the library starts by mouth but lists it too. */
export const openingRoute = (routes: readonly string[]): string | undefined => intraopFirstRoute(routes, routes[0]) ?? routes[0]

/** The same for a child, whose approved profile may list routes of its own. */
export function childOpeningRoute(routes: readonly string[], profile: { routes?: readonly string[]; defaultRoute?: string | null } | null | undefined): string | undefined {
  const usual = openingRoute(routes)
  return intraopFirstRoute([...routes, ...profile?.routes ?? []], usual ?? profile?.defaultRoute) ?? usual
}
