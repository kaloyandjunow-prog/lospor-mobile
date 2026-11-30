import React from "react"
import { Controller, useForm, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { describe, expect, it } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { preopFormSchema, type PreopFormInput } from "@/lib/preop-form-schema"

let submit: () => Promise<void> = async () => {}
let shown: FieldErrors<PreopFormInput> = {}
let setSex: (value: string) => void = () => {}

function Harness() {
  const { control, handleSubmit, formState: { errors } } = useForm<PreopFormInput>({ resolver: zodResolver(preopFormSchema) as never, defaultValues: { clinicalMode: "ADULT" } as never })
  submit = handleSubmit(() => {}, () => {})
  shown = errors
  return <Controller control={control} name="sex" render={({ field }) => { setSex = field.onChange; return <></> }} />
}

/**
 * A field marked as missing goes back to normal as soon as it is filled (the web's rule since 10.9.0). On the PWA the form's own
 * errors do it: after a refused Continue every change is checked again, and the field's error goes with its cause.
 */
describe("a field marked as wrong on the PWA, once it is filled (10.9.2)", () => {
  it("is no longer marked", async () => {
    render(<Harness />)
    await act(async () => { await submit() })
    expect(shown.sex?.message).toBeTruthy()
    await act(async () => { setSex("MALE") })
    expect(shown.sex).toBeUndefined()
  })
})
