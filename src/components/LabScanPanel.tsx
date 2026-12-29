import { useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import type * as ImagePickerModule from "expo-image-picker"
import { apiJson } from "@/lib/api"
import { notify } from "@/lib/notify"
import { colors, withAlpha, useShade } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import { capabilityMessageKey, useClinicalAiCapabilities } from "@/lib/deployment-capabilities"
import { aiScanFailureKey, isConsentRefusal } from "@/lib/ai-scan-failure"
import { prepareVitalsScanImage, type ScanImageAsset } from "@/lib/vitals-scan"

// Lazy require — native module is only present after a full expo run:android build.
 
function getImagePicker(): typeof ImagePickerModule | null {
  try { return require("expo-image-picker") } catch { return null }
}

// Re-exported rather than redeclared: web holds the identical shape, and this
// file and its web counterpart had been maintaining it separately.
import { type LabResult, type ScannedLabResult } from "@lospor/core/labs"
import { labUnitOptions, scannedShown, scannedToResult, withScannedEntry } from "@lospor/core/lab-unit-conversion"
import { LabUnitWheelField } from "@/components/LabUnitWheelField"
import { LabTestPickerField } from "@/components/LabTestPickerField"
import { getLabByName } from "@/lib/labs"
export type { LabResult }

type Props = {
  value: LabResult[]
  onAddResults: (results: LabResult[]) => void
  /**
   * Saves the draft if needed and resolves to the case id, or null if it could
   * not be saved.
   *
   * Scanning is case-scoped: the server reads AI consent from the stored case
   * and ignores anything the client claims, because a lab report photograph
   * carries the patient's name and EGN and no redaction is possible on an
   * image. That means there must be a case to read consent from before the
   * image is sent.
   */
  onEnsureCase: () => Promise<string | null>
  /**
   * The draw time to stamp on every accepted row, for a panel scanned during a
   * case. Omitted preoperatively, where a snapshot has no single draw time and
   * the clinician may not know it.
   */
  takenAt?: string
  /**
   * The case's AI consent, where the caller holds it (9.14.3). False shows why
   * scanning is unavailable instead of the camera buttons, so nobody photographs
   * a report only to be refused. Omitted, the server's answer decides.
   */
  aiOptIn?: boolean
}

export function LabScanPanel({ value, onAddResults, onEnsureCase, takenAt, aiOptIn }: Props) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  // Gated here rather than at the call site. Scanning sends a photograph of a
  // report -- patient name and EGN in its header -- to an external provider,
  // and on an appliance that is exactly what the Status external-AI switch
  // turns off. A second mount point that forgot to re-check would reopen the
  // hole silently, so the component refuses to render its own controls instead
  // of trusting every caller to remember. The server refuses the call too;
  // this is what stops the button being there to press.
  const clinicalAi = useClinicalAiCapabilities()
  const [scanning, setScanning] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [results, setResults] = useState<(ScannedLabResult & { selected: boolean })[]>([])

  async function pick(source: "camera" | "library") {
    const ImagePicker = getImagePicker()
    if (!ImagePicker) {
      notify(tc("lspNotAvailableTitle"), tc("lspNotAvailableMsg"))
      return
    }

    const permission = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()

    if (!permission.granted) {
      notify(tc("lspPermissionTitle"), tc("lspPermissionMsg"))
      return
    }

    const picked = source === "camera"
      ? await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.85, base64: true })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.85, base64: true })

    if (picked.canceled || !picked.assets[0]) return
    const asset = picked.assets[0]

    // On the web the photo is redrawn upright through a canvas: the phone stores
    // it sideways with an EXIF turn tag the AI provider ignores, and the report
    // was read at 90 degrees, values on the wrong rows (10.4.1). Native passes
    // the picker's own base64 through.
    let imageBase64: string | null = null
    let mimeType = asset.mimeType ?? "image/jpeg"
    try {
      const prepared = await prepareVitalsScanImage(asset as ScanImageAsset, { maxDimension: 3000, quality: 0.9 })
      imageBase64 = prepared.image || null
      mimeType = prepared.mimeType
    } catch { /* imageBase64 stays null */ }
    if (!imageBase64) return

    setScanning(true)
    try {
      // The case has to exist, and its consent has to be persisted, before the
      // image can be sent — the server reads consent from the record.
      const caseId = await onEnsureCase()
      if (!caseId) {
        notify(tc("lspScanFailedTitle"), tc("caseSaveFailed"))
        return
      }
      const send = () => apiJson<{ results: ScannedLabResult[] }>(`/api/cases/${caseId}/ai/read-labs`, {
        method: "POST",
        body: JSON.stringify({
          imageBase64,
          mimeType,
        }),
      })
      // A consent ticked moments ago may still be waiting on the autosave
      // debounce: wait for it once, as the advisor does, before believing the refusal.
      const data = await send().catch(async (error: unknown) => {
        if (aiOptIn !== true || !isConsentRefusal(error)) throw error
        await new Promise((r) => setTimeout(r, 2500))
        return send()
      })
      // A row is only offered ticked when the server converted it from a unit it
      // recognised. Rows with an unrecognised unit are listed with their printed
      // value for checking against the report, but never accepted by default.
      const imported = (data.results ?? []).map((r) => ({
        ...r,
        selected: r.confident !== false
          && !value.some((existing) => existing.test === r.test),
      }))
      setResults(imported)
      setReviewOpen(true)
    } catch (error) {
      notify(tc("lspScanFailedTitle"), tc(aiScanFailureKey(error, "lspScanFailedMsg")))
    } finally {
      setScanning(false)
    }
  }

  function update(idx: number, patch: Partial<LabResult & { selected: boolean }>) {
    setResults((current) => current.map((row, rowIdx) => rowIdx === idx ? { ...row, ...patch } : row))
  }

  function replace(idx: number, next: ScannedLabResult & { selected: boolean }) {
    setResults((current) => current.map((row, rowIdx) => rowIdx === idx ? next : row))
  }

  function addSelected() {
    const selected = results
      // Only a test the library has can be saved; the picker is how a row gets one.
      .filter((r) => r.selected && getLabByName(r.test) !== undefined)
      .map(({ selected: _selected, ...row }) => scannedToResult(row))
      .filter((row) => !value.some((existing) => existing.test === row.test))
      // Read off a photograph by AI, not typed in -- tag it so the API stores
      // real per-item provenance instead of defaulting the case to "manual".
      // A panel scanned during a case is stamped with the draw time the sheet
      // was opened at, so it joins the timeline as one draw rather than as
      // undated rows that cannot be placed in a trend.
      .map((row) => ({ ...row, source: "ai-scan" as const, ...(takenAt ? { takenAt } : {}) }))
    onAddResults(selected)
    setReviewOpen(false)
  }

  // Turned off for this deployment, or no provider configured. Say which,
  // rather than leaving a gap where a control used to be -- a clinician who
  // cannot find the scan button needs to know it was switched off, not wonder
  // whether the app is broken.
  if (!clinicalAi.labImageExtraction.enabled) {
    return (
      <View style={{ backgroundColor: colors.surfaceRaised, borderRadius: 16, borderCurve: "continuous", borderWidth: 1, borderColor: colors.border, padding: 14, gap: 6, marginBottom: 14 }}>
        <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "900" }}>{tc("lspScanLabReport")}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
          {tc(capabilityMessageKey(clinicalAi.labImageExtraction.reason))}
        </Text>
      </View>
    )
  }

  return (
    <View style={{ backgroundColor: colors.surfaceRaised, borderRadius: 16, borderCurve: "continuous", borderWidth: 1, borderColor: withAlpha(colors.primary, "44"), padding: 14, gap: 10, marginBottom: 14 }}>
      <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "900" }}>{tc("lspScanLabReport")}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
        {tc("lspPrivacyInstruction")}
      </Text>
      {aiOptIn === false ? (
        <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>{tc("aiScanNeedsConsent")}</Text>
      ) : (
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={() => pick("camera")} disabled={scanning} style={{ flex: 1, borderRadius: 12, borderCurve: "continuous", backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: withAlpha(colors.primary, "66"), paddingVertical: 12, alignItems: "center" }}>
          <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 13 }}>{tc("lspCamera")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => pick("library")} disabled={scanning} style={{ flex: 1, borderRadius: 12, borderCurve: "continuous", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingVertical: 12, alignItems: "center" }}>
          <Text style={{ color: colors.textSecondary, fontWeight: "900", fontSize: 13 }}>{tc("lspGallery")}</Text>
        </Pressable>
      </View>
      )}
      {scanning ? (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>{tc("lspReadingReport")}</Text>
        </View>
      ) : null}

      <Modal visible={reviewOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setReviewOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.background, padding: 16 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "900" }}>{tc("lspReviewLabs")}</Text>
            <Pressable accessibilityRole="button" onPress={() => setReviewOpen(false)}>
              <Text style={{ color: colors.textSecondary, fontSize: 15, fontWeight: "800" }}>{tc("lspClose")}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 90 }}>
            {results.length === 0 ? (
              <Text style={{ color: colors.textMuted, textAlign: "center", marginTop: 32 }}>{tc("lspNoLabResultsFound")}</Text>
            ) : results.map((row, idx) => (
              <View key={`${row.test}-${idx}`} style={{ backgroundColor: colors.surfaceRaised, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: row.selected ? withAlpha(colors.primary, "66") : colors.border, padding: 12, gap: 8 }}>
                <Pressable accessibilityRole="button" onPress={() => update(idx, { selected: !row.selected })} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "900" }}>{row.selected ? tc("lspAdd") : tc("lspSkip")}</Text>
                  <Text style={{ color: row.selected ? colors.primary : colors.textMuted, fontSize: 12, fontWeight: "900" }}>{row.selected ? tc("lspSelected") : tc("lspSkipped")}</Text>
                </Pressable>
                {/* The test is chosen from the library, never typed (10.16.0); the unit is checked again for it. */}
                <LabTestPickerField test={row.test} language={language} searchLabel={tc("searchLabs")} notInListLabel={tc("labTestNotInList")} testID={`lab-scan-${idx}`}
                  onChange={(test) => { const shown = scannedShown(row); const next = withScannedEntry({ ...row, test }, shown.value, shown.unit); replace(idx, { ...next, selected: next.confident !== false }) }} />
                {/* The value as the report printed it, in the unit chosen on the
                    wheel from ours only, so it can be checked against the paper;
                    what it becomes in our unit is shown under it (10.16.0). */}
                {(() => {
                  const shown = scannedShown(row)
                  return (
                    <>
                      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                        <TextInput value={shown.value} keyboardType="decimal-pad" onChangeText={(text) => replace(idx, withScannedEntry(row, text, shown.unit))} style={{ flex: 1, color: colors.textPrimary, backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: colors.border }} />
                        <LabUnitWheelField options={labUnitOptions(row.test)} unit={shown.unit} width={110}
                          onChange={(unit) => { const next = withScannedEntry(row, shown.value, unit); replace(idx, { ...next, selected: next.confident !== false || row.selected }) }}
                          chooseLabel={tc("labUnitChoose")} doneLabel={tc("labUnitDone")} testID={`lab-scan-${idx}`} />
                      </View>
                      {!shown.known ? (
                        <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "700" }}>{tc("labUnitUnrecognised")}</Text>
                      ) : shown.converted ? (
                        <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>= {row.value} {row.unit}</Text>
                      ) : null}
                    </>
                  )
                })()}
              </View>
            ))}
          </ScrollView>

          <Pressable accessibilityRole="button" onPress={addSelected} style={{ position: "absolute", left: 16, right: 16, bottom: 22, borderRadius: 14, borderCurve: "continuous", backgroundColor: colors.primary, paddingVertical: 14, alignItems: "center" }}>
            <Text style={{ color: shade("#fff"), fontSize: 15, fontWeight: "900" }}>{tc("lspAddSelected")}</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  )
}
