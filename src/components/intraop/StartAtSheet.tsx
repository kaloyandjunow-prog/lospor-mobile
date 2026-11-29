import { Text, TouchableOpacity } from "react-native"
import { colors, useShade } from "@/theme/colors"
import { clockTimeFromHhmm, formatClockTime } from "@lospor/core/time-entry"
import { TimeWheel } from "@/components/TimeWheel"
import { CELL_MENU_COPY } from "@/lib/intraop-cell-menu-copy"
import { Sheet } from "./Sheet"
import { formatMessage } from "@/i18n/locale"
import { usePreferences } from "@/lib/preferences-context"
import { DayStepper } from "@/components/DayStepper"
import { shiftDateKey } from "@lospor/core/intraop-time"
import { serverNow } from "@/lib/server-clock"

type Props = {
  visible: boolean
  value: string
  onClose: () => void
  onChange: (value: string) => void
  /** The day the time goes on (YYYY-MM-DD), up to two weeks back, as on the Time tab. */
  dayKey: string
  todayKey: string
  onDayChange: (key: string) => void
  onStart: (value: string) => void
}

export function StartAtSheet({ visible, value, onClose, onChange, dayKey, todayKey, onDayChange, onStart }: Props) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const parsed = clockTimeFromHhmm(value)
  const now = serverNow()
  const wheel = parsed ?? { hour: now.getHours(), minute: now.getMinutes() }
  const shown = formatClockTime(wheel)
  const canStart = true
  return (
    <Sheet visible={visible} onClose={onClose} title={tc("startAtTitle")}>
      <Text style={{ color:colors.textSecondary, fontSize:13, marginBottom:16 }}>
        {tc("startAtInstructions")}
      </Text>
      <DayStepper value={dayKey} onChange={onDayChange} todayKey={todayKey} min={shiftDateKey(todayKey, -14)} max={todayKey}
        language={language} label={tc("timingStartDate")} testID="intraop-start-at-day" />
      <Text style={{ color:colors.textMuted, fontSize:12, fontWeight:"700", letterSpacing:1.1,
        textTransform:"uppercase", marginBottom:8 }}>{tc("startTimeLabel")}</Text>
      <TimeWheel hour={wheel.hour} minute={wheel.minute} onChange={next => onChange(formatClockTime(next))} labels={CELL_MENU_COPY[language === "bg" ? "bg" : "en"].wheel} />
      <TouchableOpacity
        onPress={() => onStart(shown)}
        disabled={!canStart}
        style={{ backgroundColor: canStart ? shade("#1e1a40") : shade("#111111"),
          borderRadius:14, padding:18, alignItems:"center",
          borderWidth:1, borderColor: canStart ? shade("#6366f1") : shade("#1e2d40") }}>
        <Text style={{ color: canStart ? shade("#a5b4fc") : shade("#334155"),
          fontWeight:"900", fontSize:16 }}>
          {formatMessage(tc("startCaseAt"), { time: shown })}
        </Text>
      </TouchableOpacity>
    </Sheet>
  )
}
