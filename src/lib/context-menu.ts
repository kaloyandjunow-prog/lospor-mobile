/** The parts of a DOM element the rule reads; a real element has them all. */
type ElementLike = {
  tagName?: string
  type?: string
  isContentEditable?: boolean
  closest?: (selector: string) => unknown
}

const NOT_TEXT_INPUTS = new Set(["button", "checkbox", "radio", "range", "submit", "reset", "file", "color", "image"])

/**
 * Whether the browser's own menu (long press, right click) stays available where it was opened (10.10.x).
 *
 * The PWA takes that menu away (10.8.0): over the chart a long press opened "copy / select all" instead of the action the
 * clinician meant. Inside a field that takes text it is how a number is pasted -- an ИЗ № or an ЕГН copied from the hospital
 * system -- so there it is left alone.
 */
export function allowsContextMenu(target: unknown): boolean {
  const element = target as ElementLike | null
  if (!element || typeof element !== "object") return false
  const tag = String(element.tagName ?? "").toUpperCase()
  if (tag === "TEXTAREA") return true
  if (tag === "INPUT") return !NOT_TEXT_INPUTS.has(String(element.type ?? "text").toLowerCase())
  if (element.isContentEditable) return true
  return typeof element.closest === "function" && element.closest("[contenteditable='true']") != null
}
