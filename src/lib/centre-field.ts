/**
 * The field being typed in goes to the middle of what is visible above the on-screen keyboard (10.9.0). Shared by the web
 * app and the PWA (the same file in both). The nearest scrolling container moves first -- a sheet, a dialog or a panel with
 * its own scroll -- then the ones outside it, and the page last; a field inside a fixed panel never moves the page behind it.
 */
export function isTextField(element: Element | null): element is HTMLElement {
  if (!element) return false
  if (element instanceof HTMLTextAreaElement) return true
  if (element instanceof HTMLInputElement) return !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color"].includes(element.type)
  return element instanceof HTMLElement && element.isContentEditable
}

/** With a finger, or when the on-screen keyboard has shrunk the visible area. Not with a mouse. */
function wantsCentring(element: HTMLElement): boolean {
  if (element.closest("[data-no-centre]")) return false
  const viewport = window.visualViewport
  const keyboard = !!viewport && viewport.height < window.innerHeight - 80
  return keyboard || window.matchMedia("(pointer: coarse)").matches
}

function scrollableAncestors(element: HTMLElement): { node: HTMLElement; behind: boolean }[] {
  // `behind`: the container is outside a fixed panel the field sits in (a sheet over the page). The panel itself, and what
  // scrolls inside it, may move; what lies behind it must not, or the page jumps under the overlay (10.9.0).
  const found: { node: HTMLElement; behind: boolean }[] = []
  let behind = false
  for (let node = element.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) found.push({ node, behind })
    if (style.position === "fixed") behind = true
  }
  return found
}

/** The room added below a field near the end of its container, taken away again when the field is left. */
const spacers = new Map<HTMLElement, HTMLElement>()
function releasePadding() { for (const spacer of spacers.values()) spacer.remove(); spacers.clear() }

/**
 * A search field is marked `data-search-field` on the box that holds the field and its list of results. That whole box
 * goes to the middle of what is visible, and to the top of it when it is taller than the room, so the results under the
 * field are not left behind the keyboard. A plain field is centred by itself.
 */
function searchGroupOf(element: HTMLElement): HTMLElement | null {
  return element.closest<HTMLElement>("[data-search-field]")
}

/** The box and, when the results are drawn elsewhere on the page (a portal), the results too: top of the first to the bottom of the last. */
function groupBox(group: HTMLElement): { top: number; height: number } {
  const rect = group.getBoundingClientRect()
  const resultsId = group.getAttribute("data-search-results")
  const results = resultsId ? document.getElementById(resultsId) : null
  const bottom = results ? Math.max(rect.top + rect.height, results.getBoundingClientRect().bottom) : rect.top + rect.height
  return { top: rect.top, height: bottom - rect.top }
}

const SEARCH_MARGIN = 8

export function centreField(element: HTMLElement): void {
  if (!wantsCentring(element)) return
  const viewport = window.visualViewport
  const visibleTop = viewport?.offsetTop ?? 0
  const visibleHeight = viewport?.height ?? window.innerHeight
  const middle = visibleTop + visibleHeight / 2
  const group = searchGroupOf(element)
  const away = () => {
    if (group) {
      const box = groupBox(group)
      const wanted = visibleTop + Math.max(SEARCH_MARGIN, (visibleHeight - box.height) / 2)
      return box.top - wanted
    }
    const rect = element.getBoundingClientRect()
    return rect.top + rect.height / 2 - middle
  }
  const parents = scrollableAncestors(element).filter(entry => !entry.behind)
  for (const { node } of parents) {
    const delta = away()
    if (Math.abs(delta) <= 24) return
    node.scrollTop += delta
  }
  // The content ends before the field can reach the middle (a field near the bottom): room is added below it while it has the focus.
  const last = parents[0]?.node
  if (last && away() > 24) {
    const missing = Math.ceil(away())
    let spacer = spacers.get(last)
    if (!spacer) { spacer = document.createElement("div"); spacer.setAttribute("aria-hidden", "true"); spacer.style.height = "0px"; last.appendChild(spacer); spacers.set(last, spacer) }
    // Never more than the screen's height: moving through fields near the end, and the keyboard resizing the view, would
    // otherwise keep adding to it (10.9.0).
    spacer.style.height = `${Math.min(window.innerHeight, (parseFloat(spacer.style.height) || 0) + missing)}px`
    last.scrollTop += missing
    return
  }
  // The page itself, unless the field sits in a fixed panel (the page behind it would only jump).
  let insideFixed = false
  for (let node: HTMLElement | null = element; node && node !== document.body; node = node.parentElement) if (getComputedStyle(node).position === "fixed") { insideFixed = true; break }
  const delta = away()
  if (!insideFixed && Math.abs(delta) > 24) window.scrollBy({ top: delta })
}

/** Starts listening: on focus, and again when the keyboard has opened. Returns the stop function. */
export function installFieldCentring(): () => void {
  let pending: ReturnType<typeof setTimeout> | null = null
  let watching: ResizeObserver | null = null
  const stopWatching = () => { watching?.disconnect(); watching = null }
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as Element | null
    if (!isTextField(target)) return
    centreField(target)
    // The results arrive after the typing: when the box with the field grows or shrinks, it is placed again.
    stopWatching()
    const group = searchGroupOf(target)
    if (group && typeof ResizeObserver !== "undefined") {
      let first = true
      watching = new ResizeObserver(() => { if (first) { first = false; return } if (document.activeElement === target) centreField(target) })
      watching.observe(group)
    }
    if (pending) clearTimeout(pending)
    pending = setTimeout(() => { if (document.activeElement === target) centreField(target) }, 350)
  }
  const onResize = () => {
    const active = document.activeElement
    if (isTextField(active)) centreField(active)
  }
  const onFocusOut = () => { setTimeout(() => { if (!isTextField(document.activeElement)) { releasePadding(); stopWatching() } }, 0) }
  document.addEventListener("focusin", onFocusIn)
  document.addEventListener("focusout", onFocusOut)
  window.visualViewport?.addEventListener("resize", onResize)
  return () => {
    document.removeEventListener("focusin", onFocusIn)
    document.removeEventListener("focusout", onFocusOut)
    releasePadding()
    stopWatching()
    window.visualViewport?.removeEventListener("resize", onResize)
    if (pending) clearTimeout(pending)
  }
}
