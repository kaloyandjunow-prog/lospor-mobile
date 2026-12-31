import { atRow, type SaveIntraopEvent } from "@/lib/intraop-stamp"
import { quickPick } from "@/lib/intraop-quick-pick"
import { useState } from "react"
import type { RefObject } from "react"
import { Platform } from "react-native"
import { apiFetch } from "@/lib/api"
import { aiScanFailureKey, type ScanFailure } from "@/lib/ai-scan-failure"
import { notify } from "@/lib/notify"
import type { LogEvent } from "@/lib/intraop-log-event"
import {
  buildVitalEntry,
  hasAnyVitalValue,
  replaceVitalEvent,
  vitalEntryFeedback,
  type VitalEntryInput,
} from "@/lib/intraop-vital-entry"
import { prepareVitalsScanImage, SCAN_TIMEOUT_MS, getImagePicker, type ScanImageAsset } from "@/lib/vitals-scan"
import { pickVitalsForColumn } from "@/lib/intraop-projection"
import type { TimetableData } from "@/components/IntraopTimetable"
import {
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  kPaToMmHg,
  mmHgToKPa,
} from "@lospor/core/units"
import { cvpToCanonical, cvpToDisplay } from "@lospor/core/monitoring-values"
import { INTRAOP_COLUMN_MS } from "@lospor/core/intraop-engine"
import { airwayRemovedSince, INTRAOP_VITAL_KEYS, type IntraopVitalKey } from "@lospor/core/intraop-vitals"
import { resolveEdit } from "@/lib/edit-conflict-ask"
import { entryMeans } from "@/lib/vital-entry-means"
import { usePreferences } from "@/lib/preferences-context"
import { serverNow } from "@/lib/server-clock"

// Vitals entry, including the "change, not add" behavior (editing the vital
// already charted for this 5-minute column instead of creating a duplicate)
// and the camera-based monitor scan. The edit path bypasses the shared
// `save()` used by every other domain — it directly updates a log entry at
// the same timestamp and with the same logical ID — so this hook receives the
// lower-level log/sync primitives (syncLog, log, logRef, setLog, startRef,
// setTimetable, eventsToTimetable, roundDown5Min) instead of just `save`.
export type IbpEntry = { ibpSystolic: string; ibpDiastolic: string; ibpMap: string; nibpMap: string }
const EMPTY_IBP: IbpEntry = { ibpSystolic: "", ibpDiastolic: "", ibpMap: "", nibpMap: "" }
const EMPTY_TEXT = Object.fromEntries(INTRAOP_VITAL_KEYS.map(key => [key, ""])) as Record<IntraopVitalKey, string>

export function useVitalsEntry(
  save: SaveIntraopEvent,
  syncLog: (newLog: LogEvent[]) => Promise<boolean>,
  setEntryTs: (ts: string | null) => void,
  entryTs: string | null,
  log: LogEvent[],
  logRef: RefObject<LogEvent[]>,
  setLog: (newLog: LogEvent[]) => void,
  startRef: RefObject<Date | null>,
  setTimetable: (d: TimetableData) => void,
  eventsToTimetable: (log: LogEvent[], startTs: Date, now?: Date) => TimetableData,
  roundDown5Min: (d: Date) => Date,
  caseId: string,
  tErrorLabel: string,
  etco2Unit: "mmHg" | "kPa" = "mmHg",
  temperatureUnit: "C" | "F" = "C",
  cvpUnit: "cmH2O" | "mmHg" = "cmH2O",
) {
  const { tc, language } = usePreferences()
  // EtCO2/temp are always stored canonical (mmHg/°C) — these only convert
  // what's shown/typed in the quick-entry box to match the user's preference.
  const etco2ToDisplay = (mmHg: number) => etco2Unit === "kPa" ? Math.round(mmHgToKPa(mmHg) * 10) / 10 : mmHg
  const etco2ToCanonical = (displayVal: number) => etco2Unit === "kPa" ? kPaToMmHg(displayVal) : displayVal
  const tempToDisplay = (celsius: number) => temperatureUnit === "F" ? Math.round(celsiusToFahrenheit(celsius) * 10) / 10 : celsius
  const tempToCanonical = (displayVal: number) => temperatureUnit === "F" ? fahrenheitToCelsius(displayVal) : displayVal
  // CVP is the same arrangement as EtCO2 above, with the default inverted: the
  // column is mmHg and cmH2O is what a clinician usually reads off, because
  // that is how the transducers here are scaled.
  const cvpDisplay = (mmHg: number) => cvpToDisplay(mmHg, cvpUnit)
  const cvpCanonical = (displayVal: number) => cvpToCanonical(displayVal, cvpUnit)
  const [vitOpen, setVitOpen]   = useState(false)
  const [vitMode, setVitMode]   = useState<"full"|"bp">("full")
  const [vitScanBusy, setVitScanBusy] = useState(false)
  const [editingVitalId, setEditingVitalId] = useState<string | null>(null)
  const [vSys, setVSys]     = useState("")
  const [vDia, setVDia]     = useState("")
  const [vHR, setVHR]       = useState("")
  const [vSpO2, setVSpO2]   = useState("")
  const [vEtco2, setVEtco2] = useState("")
  const [vTemp, setVTemp]   = useState("")
  const [vBis, setVBis]     = useState("")
  const [vTof, setVTof]     = useState("")
  const [vCvp, setVCvp]     = useState("")
  // The arterial line and the cuff mean (10.2.0); systolic and diastolic above are the cuff (NIBP).
  const [vIbp, setVIbp]     = useState<IbpEntry>(EMPTY_IBP)
  const setIbp = (field: keyof IbpEntry, value: string) => setVIbp(current => ({ ...current, [field]: value }))
  // The sheet as it was opened: the reading, what its boxes held, and which means were typed since.
  const [opened, setOpened] = useState<{ event?: LogEvent; text: VitalEntryInput }>({ text: EMPTY_TEXT })
  const [typedMeans, setTypedMeans] = useState<readonly string[]>([])
  const typeIbp = (field: keyof IbpEntry, value: string) => {
    if (field === "ibpMap" || field === "nibpMap") setTypedMeans(current => [...current, field])
    setIbp(field, value)
  }
  const means = entryMeans(opened.text, { systolic: vSys, diastolic: vDia, ...vIbp }, typedMeans)
  const shownIbp: IbpEntry = { ...vIbp, ...means }
  const text: VitalEntryInput = {
    systolic: vSys,
    diastolic: vDia,
    heartRate: vHR,
    spO2: vSpO2,
    etco2: vEtco2,
    temp: vTemp,
    bis: vBis,
    tofRatio: vTof,
    cvp: vCvp,
    ...shownIbp,
  }
  const vitalEntry = buildVitalEntry(text, {
    etco2: etco2ToCanonical,
    temp: tempToCanonical,
    cvp: cvpCanonical,
  })
  const vitalFeedback = vitalEntryFeedback(vitalEntry)

  /** `eventId`: that reading, from its own menu; without it, the reading of the cell. */
  function openVitals(mode: "full"|"bp" = "full", ts?: string, eventId?: string) {
    const { existing: inCell, carryForward } = pickVitalsForColumn(log, startRef.current, ts)
    const existingAtCol = log.find(event => event.id === eventId && event.type === "vital") ?? inCell
    // "120/70" from the row panel's search. Charted at once and alone: the earlier heart rate or SpO2 is not repeated as
    // if it were read now. Over a pressure or a copied reading already in this cell the sheet opens instead, to confirm.
    const pressure = quickPick.take("vital")?.pressure
    const replaces = existingAtCol != null && (!!existingAtCol.autoFilled || existingAtCol.systolic != null || existingAtCol.diastolic != null)
    if (pressure && !replaces) {
      const reading = { systolic: pressure.systolic, diastolic: pressure.diastolic }
      if (existingAtCol) void syncLog(replaceVitalEvent(log, existingAtCol.id, { ...existingAtCol, ...reading }, existingAtCol.ts).log)
      else void save({ type: "vital", ...reading }, atRow(ts))
      return
    }
    setEntryTs(ts ?? null)
    setVitMode(mode)
    setEditingVitalId(existingAtCol?.id ?? null)
    // Editing a cell shows that cell's own values; opening an empty cell carries
    // the previous cell's vitals forward, so the clinician only adjusts what
    // changed. (The old code took the first vital in the log array here, which
    // is neither the previous cell nor reliably ordered — so carry-forward
    // pulled a stale value or nothing at all.)
    const source = existingAtCol ?? carryForward
    // Not an EtCO2 read before the airway came out: saved with the rest it would stand as measured (10.19.2).
    const until = ts ? Date.parse(ts) + INTRAOP_COLUMN_MS : serverNow().getTime() + 1
    const copied = source != null && (source !== existingAtCol || !!source.autoFilled)
    const prefill = copied && airwayRemovedSince(log, source.ts, until) ? { ...source, etco2: undefined } : source
    setTypedMeans([])
    setVSys(prefill?.systolic  != null ? String(prefill.systolic)  : "")
    setVDia(prefill?.diastolic != null ? String(prefill.diastolic) : "")
    if (pressure) { setVSys(String(pressure.systolic)); setVDia(String(pressure.diastolic)) }
    setVHR( prefill?.heartRate != null ? String(prefill.heartRate) : "")
    setVSpO2(prefill?.spO2     != null ? String(prefill.spO2)      : "")
    setVEtco2(prefill?.etco2   != null ? String(etco2ToDisplay(prefill.etco2)) : "")
    setVTemp(prefill?.temp     != null ? String(tempToDisplay(prefill.temp))   : "")
    setVBis(prefill?.bis       != null ? String(prefill.bis)       : "")
    setVTof(prefill?.tofRatio  != null ? String(prefill.tofRatio)  : "")
    setVCvp(prefill?.cvp       != null ? String(cvpDisplay(prefill.cvp)) : "")
    const ibp: IbpEntry = {
      ibpSystolic: prefill?.ibpSystolic != null ? String(prefill.ibpSystolic) : "", ibpDiastolic: prefill?.ibpDiastolic != null ? String(prefill.ibpDiastolic) : "",
      ibpMap: prefill?.ibpMap != null ? String(prefill.ibpMap) : "", nibpMap: prefill?.nibpMap != null ? String(prefill.nibpMap) : "",
    }
    setVIbp(ibp)
    const inBox = (value: number | null | undefined, display: (value: number) => number = same => same) => value != null ? String(display(value)) : ""
    setOpened({ event: existingAtCol ?? undefined, text: {
      systolic: inBox(prefill?.systolic), diastolic: inBox(prefill?.diastolic), heartRate: inBox(prefill?.heartRate), spO2: inBox(prefill?.spO2),
      etco2: inBox(prefill?.etco2, etco2ToDisplay), temp: inBox(prefill?.temp, tempToDisplay), bis: inBox(prefill?.bis),
      tofRatio: inBox(prefill?.tofRatio), cvp: inBox(prefill?.cvp, cvpDisplay), ...ibp,
    } })
    setVitOpen(true)
  }

  const shownVital = (field: string, value: number) => field === "etco2" ? etco2ToDisplay(value) : field === "temp" ? tempToDisplay(value) : field === "cvp" ? cvpDisplay(value) : value

  function confirmVitals() {
    // A charted 0 counts as a reading: a BIS of 0 is an isoelectric EEG and a
    // train-of-four of 0 is a fully paralysed patient, so this checks for
    // absence rather than falsiness.
    if (!hasAnyVitalValue(vitalEntry) || vitalFeedback.hasHardErrors) return
    if (editingVitalId) {
      const id = editingVitalId
      const at = entryTs ?? serverNow().toISOString()
      const was = opened.event?.id === id ? opened.event : undefined
      // A box left alone keeps its stored number: read back from the units on screen it would look changed.
      const edited = { ...vitalEntry }
      for (const key of INTRAOP_VITAL_KEYS) if (was && text[key] === opened.text[key] && text[key] !== "") edited[key] = was[key]
      // syncLog alone writes the log: it compares the edit with the ref, so writing the ref here first left nothing to send.
      // Optimistic close, same pattern as confirmInfusion/confirmFluid/confirmAgent —
      // don't block the sheet on the network round-trip.
      setEditingVitalId(null)
      setVitOpen(false)
      void resolveEdit({
        id, opened: was, stored: logRef.current.find(event => event.id === id), edited, fields: INTRAOP_VITAL_KEYS, language,
        show: (field, value) => String(shownVital(field, Number(value))),
      }).then(reading => syncLog(replaceVitalEvent(logRef.current, id, reading, at).log))
      return
    }
    setVitOpen(false)
    void save(vitalEntry)
  }

  async function scanVitalsFromCamera() {
    const ImagePicker = getImagePicker()
    if (!ImagePicker) {
      notify(tc("monitorScanUnavailableTitle"), tc("monitorScanUnavailableMsg"))
      return
    }
    setVitScanBusy(true)
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) {
        notify(tc("cameraPermissionDenied"), tc("cameraAccessRequired"))
        return
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: Platform.OS === "ios",
        quality: Platform.OS === "web" ? 1 : 0.25,
        base64: true,
      })
      if (result.canceled || !result.assets?.[0]) return

      const prepared = await prepareVitalsScanImage(result.assets[0] as ScanImageAsset)
      if (!prepared.image) throw new Error("Could not read the captured image.")
      if (prepared.image.length > 5_400_000) {
        throw new Error("The photo is still too large. Move closer to the monitor and try again.")
      }

      const res = await apiFetch(`/api/cases/${caseId}/vitals-scan`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
        body: JSON.stringify(prepared),
      }).catch((): never => { throw { status: 0, code: "NETWORK" } satisfies ScanFailure })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw { status: res.status, code: body.code, message: body.error } satisfies ScanFailure
      }
      const v = await res.json()
      if (v.systolic  != null) setVSys(String(v.systolic))
      if (v.diastolic != null) setVDia(String(v.diastolic))
      if (v.heartRate != null) setVHR(String(v.heartRate))
      if (v.spO2      != null) setVSpO2(String(v.spO2))
      if (v.etco2     != null) setVEtco2(String(etco2ToDisplay(v.etco2)))
      if (v.temp      != null) setVTemp(String(tempToDisplay(v.temp)))
      if (v.bis       != null) setVBis(String(v.bis))
      if (v.tofRatio  != null) setVTof(String(v.tofRatio))
      for (const field of Object.keys(EMPTY_IBP) as Array<keyof IbpEntry>) if (v[field] != null) typeIbp(field, String(v[field]))
      if ([v.systolic, v.diastolic, v.heartRate, v.spO2, v.etco2, v.temp, v.bis, v.tofRatio, v.ibpSystolic, v.ibpDiastolic, v.ibpMap, v.nibpMap].every((value: unknown) => value == null)) {
        notify(tc("noReadingsFound"), tc("noReadingsFoundMsg"))
      }
    } catch (error) {
      notify(tErrorLabel, tc(aiScanFailureKey(error, "monitorScanFailedMsg")))
    } finally {
      setVitScanBusy(false)
    }
  }

  return {
    vitOpen, setVitOpen, vitMode, setVitMode, vitScanBusy, editingVitalId, setEditingVitalId,
    vSys, setVSys, vDia, setVDia, vHR, setVHR, vSpO2, setVSpO2, vEtco2, setVEtco2, vTemp, setVTemp,
    vBis, setVBis, vTof, setVTof, vCvp, setVCvp, vIbp: shownIbp, setIbp: typeIbp,
    vitalFeedback, openVitals, confirmVitals, scanVitalsFromCamera,
  }
}
