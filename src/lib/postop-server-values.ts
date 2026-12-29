import type { PostopFormData } from "@/lib/postop-form-schema"
import { normaliseHandoverCodes } from "@/lib/postop-form-schema"
import { aldreteFromServerPostop } from "@/lib/postop-aldrete-hydration"
import { POSTOP_PAIN_ITEM_FIELDS } from "@lospor/core/postop-pain"

export type PostopRecord = Partial<PostopFormData> & {
  activityScore?: number
  respirationScore?: number
  circulationScore?: number
  consciousnessScore?: number
  spO2Score?: number
  temperaturePostop?: number
  updatedAt?: string
  syncRevision?: number
}

/** A saved postop record as the form holds it. */
export function valuesFromPostop(p: PostopRecord): PostopFormData {
  return {
    // See postop-aldrete-hydration: undefined, not 0, for unassessed -- 0 is a real, pathological score.
    ...aldreteFromServerPostop(p),
    // A recovery observation that was not recorded stays unrecorded. These
    // previously fell back to a random value in the normal adult range, which
    // was then pre-filled into the form and could be submitted unchanged --
    // the record then showed a reading nobody had taken.
    recoveryBpSystolic:   p.recoveryBpSystolic,
    recoveryBpDiastolic:  p.recoveryBpDiastolic,
    recoveryHeartRate:    p.recoveryHeartRate,
    recoverySpO2:         p.recoverySpO2,
    temperatureCelsius:   p.temperatureCelsius ?? p.temperaturePostop,
    recoveryBpUnobtainable:          p.recoveryBpUnobtainable          ?? false,
    recoveryHeartRateUnobtainable:   p.recoveryHeartRateUnobtainable   ?? false,
    recoverySpO2Unobtainable:        p.recoverySpO2Unobtainable        ?? false,
    recoveryTemperatureUnobtainable: p.recoveryTemperatureUnobtainable ?? false,
    painScoreNRS:       p.painScoreNRS,
    // null, not undefined: only null survives into a patch to clear an answer.
    ponv:               p.ponv ?? null,
    // The server sends null for "not chosen"; the form schema takes only
    // absent for these two, and a null made every autosave of a reopened
    // record fail its parse and skip without a word (10.0.0).
    disposition:        p.disposition ?? undefined,
    dispositionNotes:   p.dispositionNotes   ?? "",
    pediatricPainScale: p.pediatricPainScale ?? undefined,
    pediatricPainScore: p.pediatricPainScore,
    paedScore:          p.paedScore,
    // Pain and delirium item by item (10.0.0): unscored stays unscored.
    ...Object.fromEntries(POSTOP_PAIN_ITEM_FIELDS.map(field => [field, (p as Record<string, unknown>)[field] ?? undefined])),
    handoverItems:      normaliseHandoverCodes(Array.isArray(p.handoverItems) ? p.handoverItems : []),
    performedProcedures: Array.isArray((p as { performedProceduresJson?: unknown }).performedProceduresJson)
      ? (p as { performedProceduresJson: PostopFormData["performedProcedures"] }).performedProceduresJson
      : Array.isArray((p as { performedProcedures?: unknown }).performedProcedures) ? (p as { performedProcedures: PostopFormData["performedProcedures"] }).performedProcedures : [],
  }
}
