import { View, Text, TouchableOpacity } from "react-native"

import { Sheet } from "@/components/intraop/Sheet"
import { VitalStepper } from "@/components/VitalStepper"
import {
  calculatedFluidVolumeMl,
  FLUID_RATE_SLIDER,
  fluidEntryModeOf,
} from "@/lib/fluid-entry"
import type { ActiveFluid } from "@/lib/intraop-log-event"
import { displayClinicalCode } from "@/lib/clinical-display"
import { usePreferences } from "@/lib/preferences-context"
import { formatMessage } from "@/i18n/locale"
import { useShade } from "@/theme/shade"

export function FluidEndSheet({
  visible,
  onClose,
  target,
  customAmount,
  setCustomAmount,
  onConfirm,
  newRate,
  setNewRate,
  onChangeRate,
}: {
  visible: boolean
  onClose: () => void
  target: ActiveFluid | null
  customAmount: string
  setCustomAmount: (value: string) => void
  onConfirm: (administeredVolumeMl?: number) => void
  newRate: string
  setNewRate: (rate: string) => void
  onChangeRate: () => void
}) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const fluidLabel = (name: string) => displayClinicalCode("option:INTRAOP_FLUID", name, language, { label: name })
  const rateMode = target ? fluidEntryModeOf(target) === "RATE" : false
  const changedRate = !!target && Number(newRate) > 0 && newRate !== target.rate

  return (
    <Sheet visible={visible} onClose={onClose} title={target ? `${tc("trEndFluid")}: ${fluidLabel(target.name)}` : tc("trEndFluid")}>
      {target ? (
        <View style={{ gap:10 }}>
          {rateMode ? (
            <View style={{ gap:10, marginBottom:6 }}>
              <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", textTransform:"uppercase" }}>
                {tc("rateLabel")}
              </Text>
              <VitalStepper
                value={newRate ? Number(newRate) : undefined}
                onChange={value => setNewRate(value == null ? "" : String(value))}
                min={FLUID_RATE_SLIDER.min}
                max={FLUID_RATE_SLIDER.max}
                manualMax={Number.MAX_SAFE_INTEGER}
                step={FLUID_RATE_SLIDER.step}
                unit="mL/h"
                placeholder={tc("rateLabel")}
              />
              <TouchableOpacity accessibilityRole="button"
                testID="fluid-change-rate"
                onPress={onChangeRate}
                disabled={!changedRate}
                style={{ backgroundColor:changedRate ? shade("#0891b2") : shade("#1c1c1c"), borderRadius:10, padding:12, alignItems:"center" }}
              >
                <Text style={{ color:shade("#fff"), fontWeight:"700" }}>{tc("changeRate")}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity accessibilityRole="button"
            testID="fluid-stop-default"
            onPress={() => onConfirm()}
            style={{ backgroundColor:shade("#0f2a1a"), borderRadius:12, padding:16, alignItems:"center",
              borderWidth:1, borderColor:shade("#22c55e") }}
          >
            <Text style={{ color:shade("#86efac"), fontWeight:"700", fontSize:15 }}>
              {rateMode
                ? formatMessage(tc("stopCalculated"), { volume: calculatedFluidVolumeMl(target) })
                : formatMessage(tc("fullBag"), { volume: target.bagVolumeMl ?? target.volume })}
            </Text>
          </TouchableOpacity>

          {/* 10.13.2: +/- and the app's keypad, as every other amount; it was a box typed on the system keyboard. */}
          <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", textTransform:"uppercase" }}>{tc("actualMlGiven")}</Text>
          <View testID="fluid-actual-amount" style={{ gap:8 }}>
            <VitalStepper
              value={customAmount === "" ? undefined : Number(customAmount)}
              onChange={value => setCustomAmount(value == null ? "" : String(value))}
              min={0}
              max={rateMode ? 5000 : Number(target.bagVolumeMl ?? target.volume) || 5000}
              step={10}
              unit="mL"
              placeholder="-"
            />
            <TouchableOpacity accessibilityRole="button"
              testID="fluid-stop-actual"
              onPress={() => onConfirm(Number(customAmount))}
              disabled={!customAmount || !Number.isFinite(Number(customAmount)) || Number(customAmount) < 0}
              style={{ backgroundColor:customAmount ? shade("#22c55e") : shade("#1c1c1c"), borderRadius:10,
                padding:14, borderWidth:1, borderColor:shade("#22c55e44") }}
            >
              <Text style={{ color:shade("#fff"), fontWeight:"700" }}>{tc("useActual")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </Sheet>
  )
}
