/**
 * Typed or pasted text cut into entries at its commas (10.9.2, as the web's since 10.9.0), except a decimal comma: one between
 * two digits ("Аспирин 0,5 g"), or one right after a digit at the end of what is typed so far, which waits for the next character
 * to tell.
 */
export function splitFreeText(text: string): string[] {
  const parts: string[] = []
  let current = ""
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!
    if (char === ",") {
      const before = /\d/.test(text[index - 1] ?? "")
      const after = text[index + 1]
      const decimal = before && (after === undefined || /\d/.test(after))
      if (!decimal) { parts.push(current); current = ""; continue }
    }
    current += char
  }
  parts.push(current)
  return parts
}
