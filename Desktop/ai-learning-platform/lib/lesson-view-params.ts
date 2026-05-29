export type LessonViewTab = 'lesson' | 'practice'

export type LessonViewSearchParams = {
  tab?: string | string[]
  focus?: string | string[]
}

export function parseLessonViewTab(
  params: LessonViewSearchParams | null | undefined
): LessonViewTab {
  const raw = params?.tab
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === 'practice' ? 'practice' : 'lesson'
}

export function parseLessonViewFocus(
  params: LessonViewSearchParams | null | undefined
): boolean {
  const raw = params?.focus
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === '1' || value === 'true'
}

export function buildLessonViewQueryString(args: {
  tab: LessonViewTab
  focus: boolean
}): string {
  const params = new URLSearchParams()
  if (args.tab === 'practice') {
    params.set('tab', 'practice')
  }
  if (args.focus) {
    params.set('focus', '1')
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

/** Update URL without Next.js navigation (preserves scroll and client state). */
export function syncLessonViewToBrowserHistory(
  pathname: string,
  args: { tab: LessonViewTab; focus: boolean }
): void {
  if (typeof window === 'undefined') return
  const qs = buildLessonViewQueryString(args)
  const url = `${pathname}${qs}`
  window.history.replaceState(window.history.state, '', url)
}
