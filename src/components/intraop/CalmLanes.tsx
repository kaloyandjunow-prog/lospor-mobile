import { createContext, memo, useContext } from "react"
import { Animated, Text, View } from "react-native"
import { useShade } from "@/theme/colors"
import type { CalmLane } from "@/lib/intraop-calm"
import type { RunningItem } from "@/lib/intraop-running"

/**
 * A lane's width: 15 px each while they fit, narrower past six, never under 8. The strips carry no names of their own:
 * the dock names what runs, in the same order and colours, and the names unfold while the table moves.
 */
export function calmLaneWidth(count: number): { width: number } {
  return { width: count <= 6 ? 15 : Math.max(8, Math.floor(90 / count)) }
}

const LANE_GAP = 1
/** The width the strips take from the words of a row. */
export const calmStripsWidth = (count: number) => count * calmLaneWidth(count).width + Math.max(0, count - 1) * LANE_GAP
const NAME_ROW = 22
/** A strip's width at rest, when the strips sit packed against each other. */
export const CALM_PACKED_W = 4
/** Between packed strips, so two bags of one colour do not read as one thicker strip. */
const PACKED_GAP = 2
const PACKED_STEP = CALM_PACKED_W + PACKED_GAP

/**
 * How far the strips are spread (10.13.0): 0 at rest, packed thin at the right edge with a hair's
 * gap between them; 1 while the table moves, each in its own lane at full width with its name shown. One value for every row
 * and for the names, so they move together. Absent (a test host, a screen without it): always spread.
 */
export const CalmSpread = createContext<Animated.Value | null>(null)

/** Lane `index` of `count`: its right edge and width, packed and spread. */
export function lanePlace(index: number, count: number) {
  const { width } = calmLaneWidth(count)
  const bar = Math.max(4, width - 7)
  const fromRight = count - 1 - index
  return {
    bar,
    packedRight: fromRight * PACKED_STEP,
    spreadRight: fromRight * (width + LANE_GAP) + (width - bar) / 2,
    packedCentre: fromRight * PACKED_STEP + CALM_PACKED_W / 2,
    spreadCentre: fromRight * (width + LANE_GAP) + width / 2,
  }
}

const between = (value: Animated.Value, from: number, to: number) => value.interpolate({ inputRange: [0, 1], outputRange: [from, to] })

/**
 * The strips' names. Hidden at rest; while the table moves each tag unfolds from its packed strip, steps down to its
 * own line, shows its name and draws a line in its colour down to its strip. The rightmost strip's tag stays on top,
 * so no tag crosses another's line. Floats over the rows and ignores touches, so the rows under it stay usable.
 */
function CalmLaneNamesComponent({ lanes, open }: { lanes: CalmLane[]; open: Animated.Value }) {
  const shade = useShade()
  if (lanes.length === 0) return null
  const height = lanes.length * NAME_ROW + 8
  const dot = 8
  const pad = 4
  return (
    <View testID="calm-lane-names" pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, left: 0, height }}>
      {lanes.map((lane, index) => {
        const place = lanePlace(index, lanes.length)
        const row = lanes.length - 1 - index
        const top = row * NAME_ROW + 4
        const dotOffset = 1 + pad + dot / 2
        return (
          <View key={lane.id}>
            <Animated.View style={{ position: "absolute", top: top + NAME_ROW / 2, height: height - top - NAME_ROW / 2, right: place.spreadCentre - 1, width: 2, backgroundColor: lane.color, opacity: open }} />
            <Animated.View testID={`calm-lane-name-${lane.id}`} style={{
              position: "absolute", flexDirection: "row", alignItems: "center", height: NAME_ROW - 4, opacity: open,
              right: between(open, place.packedCentre - dotOffset, place.spreadCentre - dotOffset),
              top: between(open, 0, top),
              paddingLeft: between(open, pad, 8), paddingRight: pad,
              borderRadius: 9, backgroundColor: shade("#0b1119ee"), borderWidth: 1, borderColor: lane.color,
            }}>
              <Animated.View style={{ overflow: "hidden", maxWidth: between(open, 0, 290), marginRight: between(open, 0, 6) }}>
                <Text numberOfLines={1} style={{ color: shade("#e2e8f0"), fontSize: 12, fontWeight: "700" }}>{lane.name}</Text>
              </Animated.View>
              <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: lane.color }} />
            </Animated.View>
          </View>
        )
      })}
    </View>
  )
}

export const CalmLaneNames = memo(CalmLaneNamesComponent)

/**
 * The row's strips in fixed lanes: a lane is empty where its item does not run. Not a control, as in the classic
 * layout. A planned start and the way to a planned stop are dashed; a planned change is a dot; the hour ahead is
 * faint. The lanes' room is kept whether packed or spread, so the row's text never moves.
 */
function CalmStripsComponent({ lanes, running }: { lanes: CalmLane[]; running: RunningItem[] }) {
  const spread = useContext(CalmSpread)
  const room = calmStripsWidth(lanes.length)
  return (
    <View pointerEvents="none" style={{ width: room, alignSelf: "stretch" }}>
      {lanes.map((lane, index) => {
        const item = running.find(candidate => candidate.id === lane.id)
        if (!item) return null
        const place = lanePlace(index, lanes.length)
        const dashed = !!(item.planned || item.plannedStop || item.towardsPlannedStop)
        const faint = !dashed && !!(item.projected || item.stopped)
        return (
          <Animated.View key={lane.id} testID={`row-strip-${item.id}`} style={{
            position: "absolute", top: 0, bottom: 0, alignItems: "center", justifyContent: "center",
            right: spread ? between(spread, place.packedRight, place.spreadRight) : place.spreadRight,
            width: spread ? between(spread, CALM_PACKED_W, place.bar) : place.bar,
            backgroundColor: dashed ? "transparent" : item.color + (faint ? "33" : "99"),
            borderLeftWidth: dashed ? 2 : 0, borderRightWidth: dashed ? 2 : 0, borderColor: item.color, borderStyle: dashed ? "dashed" : "solid",
          }}>
            {item.plannedChange ? <View style={{ width: "100%", aspectRatio: 1, borderRadius: 99, backgroundColor: item.color }} /> : null}
          </Animated.View>
        )
      })}
    </View>
  )
}

export const CalmStrips = memo(CalmStripsComponent)
