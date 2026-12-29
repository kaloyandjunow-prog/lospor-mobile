type Pressures = { systolic: string; diastolic: string; nibpMap: string; ibpSystolic: string; ibpDiastolic: string; ibpMap: string }
const SETS = [["systolic", "diastolic", "nibpMap"], ["ibpSystolic", "ibpDiastolic", "ibpMap"]] as const

/**
 * The two mean boxes of the vitals sheet. A mean the sheet was opened with belongs to the pressure beside it: once that
 * is changed the box empties and the mean is worked out from the new two, unless one was typed or scanned here.
 */
export function entryMeans(opened: Pressures, now: Pressures, typed: readonly string[]): Pick<Pressures, "nibpMap" | "ibpMap"> {
  const [nibpMap, ibpMap] = SETS.map(([systolic, diastolic, mean]) => {
    const changed = [systolic, diastolic].some(key => opened[key] !== "" && opened[key] !== now[key])
    return changed && !typed.includes(mean) ? "" : now[mean]
  })
  return { nibpMap, ibpMap }
}
