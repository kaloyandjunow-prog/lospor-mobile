/** The rows of a number wheel: every step between the limits, and for a weight finer steps where the patient is small. */
export function numberWheelValues({ min, max, step, precision, unit }: { min: number; max: number; step: number; precision: number; unit?: string }): number[] {
  const values: number[] = []
  const round = (next: number) => Number(next.toFixed(Math.max(precision, 2)))

  // Weight is deliberately non-uniform, because the granularity a clinician
  // needs tracks the size of the patient. A neonate is weighed to a tenth of
  // a kilogram; nobody records a 60 kg adolescent as 60.4.
  //
  // The bands are driven by the caller's step so the adult ladder is
  // unchanged (0.5 kg to 20, then whole kilograms), while a paediatric one
  // asking for 0.1 gets tenths only where they mean something. Generating
  // 0.1 across the whole range instead produced about seven thousand rows,
  // every one of them rendered eagerly into a ScrollView.
  if (unit === "kg" && step < 1 && max > 20) {
    const bands: [number, number, number][] = [
      [min, Math.min(10, max), step],
      [Math.max(min, 10), Math.min(20, max), Math.max(step, 0.5)],
      [Math.max(min, 20), max, 1],
    ]
    for (const [from, to, increment] of bands) {
      for (let next = from; next <= to; next += increment) values.push(round(next))
    }
    return Array.from(new Set(values)).sort((left, right) => left - right)
  }

  const count = Math.floor((max - min) / step)
  for (let i = 0; i <= count; i += 1) values.push(round(min + i * step))
  return values
}

/** The row nearest a number; the first of two equally near. */
export function nearestWheelIndex(values: readonly number[], target: number): number {
  return values.reduce((nearest, candidate, index) => Math.abs(candidate - target) < Math.abs(values[nearest]! - target) ? index : nearest, 0)
}
