import { expect, it } from "vitest"
import { exactProcedureTag, procedureGroupTag } from "@lospor/core/procedure-codes"
import { preopFormSchema } from "./preop-form-schema"

// The form is validated on "Continue": a field its schema does not name is dropped, and the operation came out in English after it.
it("keeps everything a chosen operation carries", () => {
  const row = {
    code: "0SRS019", group: "Hip arthroplasty", groupBg: "Артропластика на тазобедрената става",
    domain: "Musculoskeletal", domainBg: "Опорно-двигателна система",
    description: "Replacement of Left Hip Joint", descriptionBg: "Замяна на лява тазобедрена става",
  }
  const chosen = [exactProcedureTag(row, "bg"), procedureGroupTag(row, "bg")]
  expect(preopFormSchema.shape.procedures.parse(chosen)).toEqual(chosen)
})
