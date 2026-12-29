/** The timetable rows on screen, as the list last said; empty until it has. One timetable is mounted at a time. */
let visible: ReadonlySet<number> = new Set()

export const timetableVisibleRows = {
  /** Given to the list itself, so it must stay the same function. */
  onChange: ({ viewableItems }: { viewableItems: ReadonlyArray<{ item: unknown }> }) => { visible = new Set(viewableItems.map(token => token.item as number)) },
  /** Whether the reader looks at this row. Before the list has said anything, it is where it was opened: at now. */
  shows: (col: number) => visible.size === 0 || visible.has(col),
  reset: () => { visible = new Set() },
}

export const TIMETABLE_VIEWABILITY = { itemVisiblePercentThreshold: 30 } as const
