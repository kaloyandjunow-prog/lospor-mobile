import { useState } from "react"
import { Pressable, Text, TouchableOpacity, View } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { WheelColumn } from "@/components/TimeWheel"
import { colors, useShade } from "@/theme/colors"

/**
 * The unit of a lab value (10.16.0): a fixed label where the test has one unit,
 * otherwise a field that opens the scrolling wheel with only the units the
 * conversion table knows for the test. Nothing is typed, so nothing can be
 * misspelt into a unit the register does not have.
 */
export function LabUnitWheelField({ options, unit, onChange, chooseLabel, doneLabel, testID, width }: {
  options: string[]
  /** The unit shown; one not in `options` (a printed unit nobody recognised) shows in amber, to be chosen. */
  unit: string
  onChange: (unit: string) => void
  chooseLabel: string
  doneLabel: string
  testID: string
  /** The least width; the field grows with its unit, so the unit is never cut (10.19.2). */
  width?: number
}) {
  const shade = useShade()
  const [open, setOpen] = useState(false)
  const current = options.indexOf(unit)
  const [draft, setDraft] = useState(Math.max(0, current))
  const close = () => setOpen(false)
  if (options.length <= 1) {
    return <Text style={{ minWidth: width ?? 72, flexShrink: 0, color: colors.textMuted, fontSize: 12 }}>{options[0] ?? unit}</Text>
  }
  const unknown = current < 0
  return (
    <>
      <TouchableOpacity testID={`${testID}-unit`} accessibilityRole="button" accessibilityLabel={chooseLabel} accessibilityState={{ expanded: open }}
        onPress={() => { setDraft(Math.max(0, current)); setOpen(true) }}
        style={{ minWidth: width ?? 72, flexShrink: 0, minHeight: 36, justifyContent: "center", paddingHorizontal: 8, borderRadius: 10, borderCurve: "continuous", borderWidth: 1, borderColor: unknown ? colors.warning : colors.border, backgroundColor: colors.surface }}>
        <Text style={{ color: unknown ? colors.warning : colors.textPrimary, fontSize: 12, fontWeight: "800" }}>{(unit || chooseLabel) + " ▾"}</Text>
      </TouchableOpacity>
      {open ? (
        <Modal transparent animationType="fade" visible onRequestClose={close}>
          <Pressable style={{ flex: 1, backgroundColor: shade("#000000") + "88", justifyContent: "flex-end" }} onPress={close}>
            <Pressable style={{ backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 }} onPress={() => {}}>
              <View style={{ alignItems: "center" }}>
                <WheelColumn values={options.map((_, i) => i)} value={draft} onChange={setDraft} format={(i) => options[i]} label={chooseLabel} testID={`${testID}-unit-wheel`} />
              </View>
              <TouchableOpacity accessibilityRole="button" testID={`${testID}-unit-set`} onPress={() => { onChange(options[draft]); close() }}
                style={{ marginTop: 16, minHeight: 48, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: colors.background, fontWeight: "800", fontSize: 15 }}>{doneLabel}</Text>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  )
}
