type GasEvent = { type: string; ts: string; fio2?: number | null }

/**
 * A card's oxygen row ("100 % oxygen") is done while the gas as last set, after the complication, is at or above its
 * target. Done, it is not pressed again: each press wrote another gas start at the same setting, a restart per tap.
 * It opens again once the oxygen has been turned down below the target, so a clinician can still go back to 100 %.
 */
export function gasRowSatisfied(log: readonly GasEvent[], sinceTs: string, fio2: number): boolean {
  const since = new Date(sinceTs).getTime()
  let latest: GasEvent | null = null
  let latestMs = -Infinity
  for (const event of log) {
    if (event.type !== "gas_start" && event.type !== "gas_change") continue
    const ms = new Date(event.ts).getTime()
    if (!Number.isFinite(ms) || ms <= since || ms < latestMs) continue
    latest = event
    latestMs = ms
  }
  return latest !== null && (latest.fio2 ?? 0) >= fio2
}
