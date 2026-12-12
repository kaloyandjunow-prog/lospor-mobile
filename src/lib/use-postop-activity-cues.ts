import { caseActivitySection } from "@lospor/core/case-activity"
import { useReportCaseSection } from "@/lib/case-activity-store"
import { useLiveSectionPull } from "@/lib/use-live-section-pull"
import { postopFormSchema, type PostopFormData } from "@/lib/postop-form-schema"

type Values = Record<string, unknown>

/**
 * Editing cues on the postop screen (10.15.0): the others see which section this screen is on, and a colleague's
 * saved change comes into the open form (see use-live-section-pull). The payload is built as the autosave builds
 * it, from the form as the schema reads it, so a form with nothing unsaved is seen as such.
 */
export function usePostopActivityCues({ caseId, section, loading, form, payloadFrom, valuesFromPostop, lastSavedJsonRef }: {
  caseId: string
  section: string | null
  loading: boolean
  form: { getValues: () => unknown; setValue: (name: never, value: never, options?: { shouldDirty?: boolean }) => void }
  payloadFrom: (data: PostopFormData) => unknown
  valuesFromPostop: (saved: never, mode: "ADULT" | "PEDIATRIC") => unknown
  lastSavedJsonRef: { current: string | null }
}) {
  useReportCaseSection(caseId, caseActivitySection("postop", section))
  const payloadOf = (values: Values) => {
    const parsed = postopFormSchema.safeParse(values)
    return payloadFrom((parsed.success ? parsed.data : values) as PostopFormData) as Values
  }
  useLiveSectionPull(caseId, "postop", {
    getValues: () => form.getValues() as Values,
    setValue: form.setValue as unknown as (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void,
    payloadOf,
    toForm: (saved, mode) => valuesFromPostop(saved as never, mode) as Values,
    // The screen's autosave compares with this: taking in a colleague's change is not a change of this screen's.
    afterTakeIn: values => { lastSavedJsonRef.current = JSON.stringify(payloadOf(values)) },
  }, !loading)
}
