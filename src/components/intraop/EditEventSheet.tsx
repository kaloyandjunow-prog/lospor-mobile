import { useState } from "react"
import { doseEntryNotice, doseEntryRefusal } from "@lospor/core/dose-entry"
import { Text, TextInput, TouchableOpacity, View } from "react-native"
import type { LogEvent } from "@/lib/intraop-log-event"
import { VitalStepper } from "@/components/VitalStepper"
import { Sheet } from "./Sheet"
import { formatMessage } from "@/i18n/locale"
import { usePreferences } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"

type Props = {
  visible: boolean
  event: LogEvent | null
  dose: string
  time: string
  /** This patient's range for the drug and route, to warn beside a dose outside it; saving stays possible. */
  doseRange?: { min: number; max: number; unit: string; cautionAbove?: number } | null
  onClose: () => void
  onDoseChange: (value: string) => void
  onTimeChange: (value: string) => void
  onConfirm: () => void
}

export function EditEventSheet({
  visible,
  event,
  dose,
  time,
  doseRange,
  onClose,
  onDoseChange,
  onTimeChange,
  onConfirm,
}: Props) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const doseNotice = doseRange && event?.unit
    ? doseEntryNotice({ dose, unit: event.unit, min: doseRange.min, max: doseRange.max, cautionAbove: doseRange.cautionAbove, rangeUnit: doseRange.unit, locale: language })?.text
    : undefined
  // Said for as long as the box holds what it held when the text was refused.
  const [refused, setRefused] = useState<{ eventId?: string; dose: string; text: string } | null>(null)
  const refusal = refused && refused.dose === dose && refused.eventId === event?.id ? refused.text : null
  function typeDose(text: string) {
    const problem = doseEntryRefusal({ text, unit: event?.unit, locale: language })
    setRefused(problem ? { eventId: event?.id, dose, text: problem.text } : null)
    if (!problem) onDoseChange(text)
  }
  const eventName = event?.name ?? tc("eventFallback")
  return (
    <Sheet visible={visible} onClose={onClose} title={formatMessage(tc("editEventTitle"), { name: eventName })}>
      {event && (
        <View style={{ gap:14 }}>
          <View>
            {event.bolus ? (
              <View testID="edit-bolus-volume">
                <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1,
                  textTransform:"uppercase", marginBottom:8 }}>{tc("fluidVolumeLabel")}</Text>
                <VitalStepper value={dose ? Number(dose) : null} onChange={value => onDoseChange(value == null ? "" : String(value))}
                  min={0} max={1000} manualMax={5000} step={10} precision={0} unit="mL" />
              </View>
            ) : null}
            {event.type === "drug" && (
              <>
                <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1,
                  textTransform:"uppercase", marginBottom:8 }}>{formatMessage(tc("doseLabel"), { unit: event.unit ?? "" })}</Text>
                <TextInput
                  style={{ backgroundColor:shade("#111111"), color:shade("#fff"), borderRadius:10, padding:12,
                    fontSize:22, borderWidth:1, borderColor:shade("#3e3e3e"), textAlign:"center" }}
                  keyboardType="decimal-pad"
                  value={dose}
                  onChangeText={typeDose}
                />
                {refusal ? <Text testID="dose-refused" accessibilityRole="alert" style={{ color:shade("#fbbf24"), fontSize:13, lineHeight:18, fontWeight:"700", marginTop:8 }}>{refusal}</Text> : null}
                {doseNotice ? <Text testID="dose-range-notice" accessibilityRole="alert" style={{ color:shade("#fbbf24"), fontSize:13, lineHeight:18, fontWeight:"700", marginTop:8 }}>{doseNotice}</Text> : null}
              </>
            )}
          </View>
          <View>
            <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1,
              textTransform:"uppercase", marginBottom:8 }}>{tc("timeLabel")}</Text>
            <TextInput
              style={{ backgroundColor:shade("#111111"), color:shade("#fff"), borderRadius:10, padding:12,
                fontSize:22, borderWidth:1, borderColor:shade("#3e3e3e"), textAlign:"center" }}
              placeholder={tc("timeExample")}
              placeholderTextColor={shade("#475569")}
              value={time}
              onChangeText={onTimeChange}
            />
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={onConfirm}
            style={{ backgroundColor:shade("#2563eb"), borderRadius:12, padding:16, alignItems:"center" }}>
            <Text style={{ color:shade("#fff"), fontWeight:"700", fontSize:15 }}>{tc("saveChanges")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </Sheet>
  )
}
