import { useEffect, useRef, useState } from "react"
import { Platform, Text, TouchableOpacity, View } from "react-native"
import type { PatientQuestionnaireFill } from "@lospor/core/patient-questionnaire"
import { AppModal } from "@/components/AppModal"
import { formatMessage } from "@/i18n/locale"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { startQrCamera, type QrCameraStop } from "@/lib/qr-camera-web"
import { applyQuestionnaireFill, readQuestionnaireQr } from "@/lib/questionnaire-scan"
import { colors, useShade } from "@/theme/colors"

type Form = Parameters<typeof applyQuestionnaireFill>[1]
type Props = {
  /** The hospital's switch for this population (Status); off, nothing is drawn. */
  enabled: boolean
  pediatric: boolean
  form: Form
  tc: (key: ClinicalStringKey) => string
  language: string
  /** The profile's questions, to name the ones whose recorded Yes was kept. */
  questions?: readonly { stableKey: string; labelEn: string; labelBg: string }[]
}

/**
 * The patient questionnaire's scan (10.17.0), just before the AI section: the code on the patient's phone fills the
 * form's answers at once, and what the patient gave for age, sex, height and weight is shown to check it is them.
 * The camera is the browser's, so it is offered in the PWA only.
 */
export function QuestionnaireScan({ enabled, pediatric, form, tc, language, questions }: Props) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<{ count: number; kept: string[]; fill: PatientQuestionnaireFill } | null>(null)
  if (!enabled || Platform.OS !== "web") return null
  const details = done ? [
    done.fill.age != null ? formatMessage(tc("questionnaireYears"), { age: done.fill.age }) : null,
    done.fill.sex ? tc(done.fill.sex === "MALE" ? "male" : "female") : null,
    done.fill.heightCm != null ? `${done.fill.heightCm} cm` : null,
    done.fill.weightKg != null ? `${done.fill.weightKg} kg` : null,
  ].filter(Boolean).join(" · ") : ""
  const nameOf = (key: string) => {
    const question = questions?.find(item => item.stableKey === key)
    return question ? (language.toLowerCase().startsWith("bg") ? question.labelBg : question.labelEn) : key
  }
  const onRead = (fill: PatientQuestionnaireFill) => {
    const { written, kept } = applyQuestionnaireFill(fill, form, language)
    setDone({ count: written, kept, fill })
    setOpen(false)
  }
  return (
    <View style={{ marginBottom: 16 }}>
      <TouchableOpacity testID="questionnaire-scan" accessibilityRole="button" onPress={() => setOpen(true)}
        style={{ minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surfaceRaised, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ color: colors.primary, fontSize: 24 }}>⌗</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "800" }}>{tc("questionnaireScan")}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 }}>{tc("questionnaireScanHint")}</Text>
        </View>
      </TouchableOpacity>
      {done ? (
        <View testID="questionnaire-scanned" style={{ marginTop: 8, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.success, backgroundColor: colors.surfaceRaised, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.success, fontSize: 14, fontWeight: "800" }}>{formatMessage(tc("questionnaireScanned"), { count: done.count })}</Text>
            {details ? <Text style={{ color: colors.textPrimary, fontSize: 13, marginTop: 2 }}>{formatMessage(tc("questionnairePatient"), { details })}</Text> : null}
            {done.kept.length > 0 ? <Text testID="questionnaire-kept" style={{ color: colors.warning, fontSize: 14, lineHeight: 20, fontWeight: "700", marginTop: 6 }}>{formatMessage(tc("questionnaireKept"), { questions: done.kept.map(nameOf).join("; ") })}</Text> : null}
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={tc("calmClose")} onPress={() => setDone(null)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: colors.textMuted, fontSize: 20 }}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {open ? (
        <ScanCamera pediatric={pediatric} tc={tc} onClose={() => setOpen(false)} onRead={onRead} />
      ) : null}
    </View>
  )
}

function ScanCamera({ pediatric, tc, onClose, onRead }: {
  pediatric: boolean
  tc: (key: ClinicalStringKey) => string
  onClose: () => void
  onRead: (fill: PatientQuestionnaireFill) => void
}) {
  // On the web a View is a DOM element: the camera's picture goes in it.
  const host = useRef<HTMLElement | null>(null)
  const shade = useShade()
  const [message, setMessage] = useState<string | null>(null)
  const handled = useRef(false)
  const read = useRef(onRead)
  read.current = onRead
  useEffect(() => {
    let stop: QrCameraStop = () => {}
    let cancelled = false
    const node = host.current
    if (!node) return
    void startQrCamera(node, text => {
      if (handled.current) return
      void readQuestionnaireQr(text).then(result => {
        if (handled.current || cancelled) return
        if (!result.ok) { setMessage(tc(result.reason === "not-ours" ? "questionnaireNotOurs" : "questionnaireUnreadable")); return }
        if ((result.fill.population === "PEDIATRIC") !== pediatric) { setMessage(tc(pediatric ? "questionnaireForAdult" : "questionnaireForChild")); return }
        handled.current = true
        read.current(result.fill)
      })
    }, () => setMessage(tc("questionnaireNoCamera"))).then(stopper => { if (cancelled) stopper(); else stop = stopper })
    return () => { cancelled = true; stop() }
  }, [pediatric, tc])
  return (
    <AppModal visible transparent animationType="fade" onRequestClose={onClose}>
      <View testID="questionnaire-camera" style={{ flex: 1, backgroundColor: shade("#050505") }}>
        <View ref={node => { host.current = node as unknown as HTMLElement | null }} style={{ flex: 1 }} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 20, gap: 12, backgroundColor: shade("#050505") + "99" }}>
          <Text style={{ color: shade("#fefefe"), fontSize: 16, fontWeight: "700", textAlign: "center" }}>{message ?? tc("questionnaireScanAim")}</Text>
          <TouchableOpacity accessibilityRole="button" testID="questionnaire-camera-close" onPress={onClose}
            style={{ minHeight: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: shade("#fefefe") }}>
            <Text style={{ color: shade("#fefefe"), fontSize: 16, fontWeight: "800" }}>{tc("calmClose")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </AppModal>
  )
}
