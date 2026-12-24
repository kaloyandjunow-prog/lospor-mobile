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
    // A container that may scroll counts even while its content fits (10.16): a centred form, a login, has nothing to
    // scroll, and room is then added below the field so it can still move up above the keyboard.
    if (/(auto|scroll)/.test(style.overflowY)) found.push({ node, behind })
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

/**
 * Any search field (its keyboard key is Search: `returnKeyType="search"`) not marked as a group goes to the top of what is
 * visible (10.16), so the results that appear under it have the room down to the keyboard. Centred, only one showed.
 */
function isSearchInput(element: HTMLElement): boolean {
  return element.getAttribute("enterkeyhint") === "search" || (element instanceof HTMLInputElement && element.type === "search")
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
/** Long enough for a browser's smooth scroll to end. */
const GLIDE_MS = 600

export function centreField(element: HTMLElement, options: { glide?: boolean } = {}): void {
  if (!wantsCentring(element)) return
  const glide = options.glide === true
  moveField(element, glide)
  if (!glide) uncover(element)
  // A list shows its scroll-up arrow only after it has scrolled: looked at again once that has been drawn, or once the
  // glide has ended -- stepping in halfway would make the list jerk.
  setTimeout(() => { if (isFocused(element)) uncover(element) }, glide ? GLIDE_MS : 150)
}

/**
 * Something drawn over the field where it landed -- the arrow at the top of a list that can scroll up, a bar fixed over
 * the list -- is stepped back from (10.16): the list moves down until the field is clear, at most twice.
 */
function uncover(element: HTMLElement) {
  const container = scrollableAncestors(element).find(entry => !entry.behind)?.node
  if (!container || typeof document.elementFromPoint !== "function") return
  for (let attempt = 0; attempt < 2; attempt++) {
    const rect = element.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 2)
    if (!hit || hit === element || element.contains(hit) || hit.contains(element)) return
    const cover = hit.getBoundingClientRect()
    if (cover.bottom <= rect.top || cover.top > rect.top + 2) return
    const before = container.scrollTop
    container.scrollTop -= Math.ceil(cover.bottom - rect.top + SEARCH_MARGIN)
    if (container.scrollTop === before) return
  }
}

function moveField(element: HTMLElement, glide: boolean): void {
  const viewport = window.visualViewport
  const screenTop = viewport?.offsetTop ?? 0
  const screenHeight = viewport?.height ?? window.innerHeight
  const group = searchGroupOf(element)
  // What can be seen: the part of the screen above the keyboard, cut to the container that scrolls (10.16). In a sheet that
  // is the list under its title: aiming at the top of the screen pushed a search field up under the title, out of sight.
  const band = (container?: HTMLElement) => {
    let top = screenTop
    let bottom = screenTop + screenHeight
    if (container) {
      const rect = container.getBoundingClientRect()
      if (rect.height > 0) { top = Math.max(top, rect.top); bottom = Math.min(bottom, rect.bottom) }
    }
    return bottom - top > 80 ? { top, height: bottom - top } : { top: screenTop, height: screenHeight }
  }
  const away = (container?: HTMLElement) => {
    const { top, height } = band(container)
    if (group) {
      const box = groupBox(group)
      const wanted = top + Math.max(SEARCH_MARGIN, (height - box.height) / 2)
      return box.top - wanted
    }
    const rect = element.getBoundingClientRect()
    if (isSearchInput(element)) return rect.top - (top + SEARCH_MARGIN)
    return rect.top + rect.height / 2 - (top + height / 2)
  }
  const parents = scrollableAncestors(element).filter(entry => !entry.behind)
  // A plain field already well inside what is visible stays where it is (10.16): moving through a form with Next, the
  // list jumped on every field. Only one near an edge, or out of sight, is brought to the middle.
  if (!group && !isSearchInput(element)) {
    const { top, height } = band(parents[0]?.node)
    const rect = element.getBoundingClientRect()
    if (rect.top >= top + height * 0.2 && rect.top + rect.height <= top + height * 0.8) return
  }
  // From one field to the next with the keyboard already open, the list glides to the new row instead of jumping (10.16),
  // when it can take the whole move by itself.
  const nearest = parents[0]?.node
  if (glide && nearest && typeof Element.prototype.scrollTo === "function") {
    const delta = away(nearest)
    const target = nearest.scrollTop + delta
    if (Math.abs(delta) > 24 && target >= 0 && target <= nearest.scrollHeight - nearest.clientHeight) {
      // The browser's own scrollTo: react-native-web puts a scrollTo({ x, y }) of its own on a ScrollView's node, which
      // read no y here and scrolled the list to the top.
      const scrollTo = Element.prototype.scrollTo as (this: Element, options: ScrollToOptions) => void
      scrollTo.call(nearest, { top: target, behavior: "smooth" })
      return
    }
  }
  for (const { node } of parents) {
    const delta = away(node)
    if (Math.abs(delta) <= 24) return
    node.scrollTop += delta
  }
  // The content ends before the field can reach the middle (a field near the bottom): room is added below it while it has the focus.
  const last = parents[0]?.node
  if (last && away(last) > 24) {
    const missing = Math.ceil(away(last))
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

/** Still the field being typed in? Asked from timers, which may fire after the page itself has gone. */
function isFocused(element: Element): boolean {
  return typeof document !== "undefined" && document.activeElement === element
}

/** Starts listening: on focus, and again when the keyboard has opened. Returns the stop function. */
export function installFieldCentring(): () => void {
  let pending: ReturnType<typeof setTimeout> | null = null
  let watching: ResizeObserver | null = null
  const stopWatching = () => { watching?.disconnect(); watching = null }
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as Element | null
    if (!isTextField(target)) return
    // Coming from another field, the keyboard stays open: the move glides.
    const glide = isTextField(event.relatedTarget as Element | null)
    centreField(target, { glide })
    // The results arrive after the typing: when the box with the field grows or shrinks, it is placed again.
    stopWatching()
    const group = searchGroupOf(target)
    if (group && typeof ResizeObserver !== "undefined") {
      let first = true
      watching = new ResizeObserver(() => { if (first) { first = false; return } if (document.activeElement === target) centreField(target) })
      watching.observe(group)
    }
    if (pending) clearTimeout(pending)
    pending = setTimeout(() => { if (isFocused(target)) centreField(target) }, glide ? GLIDE_MS : 350)
  }
  const onResize = () => {
    const active = document.activeElement
    if (isTextField(active)) centreField(active)
  }
  const onFocusOut = () => { setTimeout(() => { if (typeof document !== "undefined" && !isTextField(document.activeElement)) { releasePadding(); stopWatching() } }, 0) }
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
