/**
 * The keyboard's Enter goes on to the next field of the same form (10.16), in the PWA: typing vitals, Enter after the
 * heart rate is the blood pressure. The last field's Enter closes the keyboard. A popup is a form of its own: Enter never
 * leaves it for a field of the screen behind.
 *
 * Fields with their own Enter keep it, marked by their keyboard key (`returnKeyType`): Search runs the search, Go and
 * Send submit, Done finishes. A field can also opt out with `data-no-next` on itself or a box around it. A text box of
 * several lines keeps Enter for a new line.
 */
const OWN_ENTER = new Set(["search", "go", "send", "done"])
/** Set on a field whose Enter key label this file chose, so the choice is made again the next time. */
const AUTO = "data-enter-auto"

function isTypedInto(element: Element): element is HTMLInputElement | HTMLTextAreaElement {
  if (element instanceof HTMLTextAreaElement) return true
  return element instanceof HTMLInputElement && !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color", "hidden"].includes(element.type)
}

function reachable(element: HTMLInputElement | HTMLTextAreaElement): boolean {
  if (element.disabled || element.readOnly || element.inputMode === "none") return false
  if (element.closest("[aria-hidden='true'], [inert]")) return false
  return element.getClientRects().length > 0
}

/** A field that moves on with Enter: one line, not marked as having its own Enter. */
export function movesOnWithEnter(element: Element | null): element is HTMLInputElement {
  if (!(element instanceof HTMLInputElement) || !isTypedInto(element)) return false
  if (element.closest("[data-no-next]")) return false
  const hint = element.getAttribute("enterkeyhint")
  return !(hint && OWN_ENTER.has(hint) && !element.hasAttribute(AUTO))
}

/** The fields of the form the field is in: the popup it sits in, or else the whole screen, in reading order. */
function formFields(element: HTMLElement): (HTMLInputElement | HTMLTextAreaElement)[] {
  const scope = element.closest<HTMLElement>("[aria-modal='true']") ?? element.ownerDocument.body
  return [...scope.querySelectorAll("input, textarea")].filter(isTypedInto).filter(field => field === element || reachable(field))
}

export function nextField(element: HTMLElement): HTMLInputElement | HTMLTextAreaElement | null {
  const fields = formFields(element)
  const index = fields.indexOf(element as HTMLInputElement)
  return index >= 0 ? fields[index + 1] ?? null : null
}

export function installEnterToNext(doc: Document = document): () => void {
  // The key shows what it will do: Next while a field follows, Done on the last one. Every field of the form gets its
  // label at once, before Enter moves to it: changing the label of a field that has the focus makes Android's keyboard
  // start again, and it closed and opened for a moment on every Next -- the screen shook.
  const label = (field: Element, hint: string) => {
    if (!movesOnWithEnter(field)) return
    if (field.hasAttribute("enterkeyhint") && !field.hasAttribute(AUTO)) return
    if (field.getAttribute("enterkeyhint") !== hint) field.setAttribute("enterkeyhint", hint)
    if (!field.hasAttribute(AUTO)) field.setAttribute(AUTO, "")
  }
  const onFocus = (event: FocusEvent) => {
    const target = event.target as Element | null
    if (!movesOnWithEnter(target)) return
    const fields = formFields(target)
    fields.forEach((field, index) => label(field, index < fields.length - 1 ? "next" : "done"))
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.defaultPrevented) return
    const field = event.target as Element | null
    if (!movesOnWithEnter(field)) return
    event.preventDefault()
    const next = nextField(field)
    // Without the browser's own scroll to the field: the centring moves the list once, and two moves in a row shook it.
    if (next) next.focus({ preventScroll: true })
    else field.blur()
  }
  doc.addEventListener("focusin", onFocus)
  // Before the field's own handling: react-native-web stops the key there and closes the keyboard. Taken first, Enter is
  // marked as handled and the field leaves it alone.
  doc.addEventListener("keydown", onKey, true)
  return () => {
    doc.removeEventListener("focusin", onFocus)
    doc.removeEventListener("keydown", onKey, true)
  }
}
