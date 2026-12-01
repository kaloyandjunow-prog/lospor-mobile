/**
 * The id of the auto-filled vital for one 5-minute row: the same row, the same id, whoever fills it and however often.
 *
 * Auto-fill used to give each fill its own random id. Coming back to the app (switching to another app and back) could
 * make two runs plan the same empty row from a log that did not yet show the first run's entry, and each saved its own
 * entry: two records for one row (seen on the hospital test appliance, one of the pair put away seconds later). With
 * one id per row a second save is another version of the same entry, never a second entry, so no stale log, no
 * overlapping run and no queue replay can make a row appear twice.
 */
export function autoFillVitalEventId(rowTs: string): string {
  const ms = new Date(rowTs).getTime()
  if (!Number.isFinite(ms)) throw new RangeError(`Not a time: ${rowTs}`)
  return `autofill-${ms}`
}
