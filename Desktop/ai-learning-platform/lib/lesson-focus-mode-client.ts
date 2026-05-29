/**
 * Client persistence for immersive lesson focus mode (survives refresh & tab switches).
 */

export const LESSON_FOCUS_MODE_STORAGE_KEY = 'lesson-focus-mode:v1'

export function readLessonFocusModeFromStorage(): boolean | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(LESSON_FOCUS_MODE_STORAGE_KEY)
    if (raw === '1' || raw === 'true') return true
    if (raw === '0' || raw === 'false') return false
    return null
  } catch {
    return null
  }
}

export function writeLessonFocusModeToStorage(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(LESSON_FOCUS_MODE_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    /* ignore quota */
  }
}

/** Prefer stored session choice, then URL hint from server render. */
export function resolveLessonFocusMode(initialFromUrl: boolean): boolean {
  const stored = readLessonFocusModeFromStorage()
  if (stored !== null) return stored
  return initialFromUrl
}

export function appendFocusQueryToHref(href: string, focus: boolean): string {
  if (!focus || !href) return href
  try {
    const url = new URL(href, typeof window !== 'undefined' ? window.location.origin : 'http://local')
    url.searchParams.set('focus', '1')
    if (href.startsWith('http')) return url.toString()
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    const sep = href.includes('?') ? '&' : '?'
    return href.includes('focus=') ? href : `${href}${sep}focus=1`
  }
}
