import {
  parsePatientQuestionnairePayload,
  patientQuestionnaireFill,
  splitPatientQuestionnaireQr,
  type PatientQuestionnaireFill,
} from "@lospor/core/patient-questionnaire"
import type { PreopAnswerInput } from "@lospor/core/preop-assessment"

/**
 * The patient questionnaire scan (10.17.0): the answer code a patient's phone shows, read into the preoperative form.
 * Every answer in the code is written; the doctor checks the rows after. Height and weight are taken only where the
 * form has none: the form's own come from the hospital record.
 */
export type QuestionnaireRead =
  | { ok: true; fill: PatientQuestionnaireFill }
  | { ok: false; reason: "not-ours" | "unreadable" }

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === "undefined") return null
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

/** What a scanned text says, or why it cannot be used. */
export async function readQuestionnaireQr(text: string): Promise<QuestionnaireRead> {
  const split = splitPatientQuestionnaireQr(text)
  if (!split) return { ok: false, reason: "not-ours" }
  const bytes = split.compressed ? await inflateRaw(split.bytes) : split.bytes
  if (!bytes) return { ok: false, reason: "unreadable" }
  try {
    const payload = parsePatientQuestionnairePayload(JSON.parse(new TextDecoder().decode(bytes)))
    return payload ? { ok: true, fill: patientQuestionnaireFill(payload) } : { ok: false, reason: "unreadable" }
  } catch {
    return { ok: false, reason: "unreadable" }
  }
}

type Tag = { code?: string; label?: string; inn?: string; atcCode?: string }
type Form = { getValues: (name: string) => unknown; setValue: (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void }

const same = (a: string | undefined, b: string | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase()

/** A list with the new entries added after the ones there, none twice. */
function addTags<T extends Tag>(current: unknown, added: T[], isSame: (a: T, b: T) => boolean): T[] | null {
  const list = Array.isArray(current) ? [...current as T[]] : []
  let changed = false
  for (const tag of added) if (!list.some(existing => isSame(existing, tag))) { list.push(tag); changed = true }
  return changed ? list : null
}

/** Writes a scan into the form; says how many answers it wrote. */
export function applyQuestionnaireFill(fill: PatientQuestionnaireFill, form: Form, language: string): number {
  const dirty = { shouldDirty: true }
  let written = 0
  for (const [field, value] of Object.entries(fill.fields)) { form.setValue(field, value, dirty); written++ }

  if (fill.answers.length) {
    const byKey = new Map<string, PreopAnswerInput>()
    for (const answer of (form.getValues("preopAnswers") as PreopAnswerInput[] | undefined) ?? []) byKey.set(answer.stableKey, answer)
    for (const answer of fill.answers) byKey.set(answer.stableKey, answer)
    form.setValue("preopAnswers", [...byKey.values()], dirty)
    written += fill.answers.length
  }

  const bg = language.toLowerCase().startsWith("bg")
  const comorbidities = addTags(form.getValues("comorbidities"), fill.comorbidities.map((item): Tag & Record<string, unknown> => item.code
    ? { code: item.code, sub: item.code, label: bg ? item.labelBg : item.labelEn, system: "ICD-10", labelEn: item.labelEn, labelBg: item.labelBg }
    : { label: item.labelBg }), (a, b) => (a.code && b.code ? a.code === b.code : same(a.label, b.label)))
  if (comorbidities) { form.setValue("comorbidities", comorbidities, dirty); written += fill.comorbidities.length }

  const addLabels = (field: string, labels: string[]) => {
    const list = addTags(form.getValues(field), labels.map((label): Tag => ({ label })), (a, b) => same(a.label, b.label))
    if (list) { form.setValue(field, list, dirty); written += labels.length }
  }
  addLabels("currentMedications", fill.medications)
  if (fill.allergens.length) {
    // An allergen is only kept while allergies are Yes.
    form.setValue("allergies", true, dirty)
    addLabels("allergyDetails", fill.allergens)
  }

  if (fill.heightCm != null && form.getValues("heightCm") == null) { form.setValue("heightCm", Math.round(fill.heightCm), dirty); written++ }
  if (fill.weightKg != null && form.getValues("weightKg") == null) { form.setValue("weightKg", Math.round(fill.weightKg * 10) / 10, dirty); written++ }
  return written
}
