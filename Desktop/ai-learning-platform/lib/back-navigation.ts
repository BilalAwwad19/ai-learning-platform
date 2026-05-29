/** Routes where back navigation should never appear */
const EXCLUDED_PATHS = new Set(['/', '/login', '/signup', '/forgot-password'])

/** Top-level hub routes (no back — use sidebar instead) */
const HUB_PATHS = new Set([
  '/dashboard',
  '/courses',
  '/progress',
  '/settings',
  '/my-courses',
  '/admin',
  '/admin/courses',
  '/admin/users',
  '/admin/settings',
  '/admin/enrollments',
  '/admin/final-projects',
])

export type BackBreadcrumb = {
  label: string
  href?: string
}

export type BackNavigationState = {
  backHref: string | null
  backLabel: string
  title?: string
  breadcrumbs: BackBreadcrumb[]
}

/** Strip trailing slashes for stable matching (Next.js typically omits them). */
export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

/** Layout-level fallback when history back is unavailable (direct URL access). */
export function getFallbackForPath(pathname: string): string {
  const n = normalizePathname(pathname)
  if (n.startsWith('/admin')) return '/admin'
  return '/dashboard'
}

/** @deprecated Prefer getFallbackForPath(pathname) */
export function getBackFallbackPath(isAdmin: boolean): string {
  return isAdmin ? '/admin' : '/dashboard'
}

export function shouldShowBackButton(pathname: string): boolean {
  const path = normalizePathname(pathname)
  if (EXCLUDED_PATHS.has(path)) return false
  if (HUB_PATHS.has(path)) return false
  return true
}

/** True when the user likely arrived via in-app navigation (safe for router.back()). */
export function canGoBackInApp(): boolean {
  if (typeof window === 'undefined') return false

  const referrer = document.referrer
  if (referrer) {
    try {
      const refUrl = new URL(referrer)
      if (
        refUrl.origin === window.location.origin &&
        refUrl.pathname !== window.location.pathname
      ) {
        return true
      }
    } catch {
      /* ignore invalid referrer */
    }
  }

  return window.history.length > 1
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

function matchPath(
  pathname: string,
  pattern: RegExp,
  keys: string[]
): Record<string, string> | null {
  const match = pathname.match(pattern)
  if (!match) return null
  const groups: Record<string, string> = {}
  for (let i = 0; i < keys.length; i++) {
    const value = match[i + 1]
    if (value !== undefined) groups[keys[i]] = decodeSegment(value)
  }
  return groups
}

/**
 * Resolves logical back target and default breadcrumbs from the URL alone.
 * Pages can override via DashboardPageHeader / BackNavigationSetter.
 */
export function resolveBackNavigation(
  pathname: string
): BackNavigationState | null {
  const path = normalizePathname(pathname)
  if (!shouldShowBackButton(path)) return null

  const fallback = getFallbackForPath(path)

  const lessonMatch = matchPath(
    path,
    /^\/courses\/([^/]+)\/lessons\/([^/]+)$/,
    ['courseId', 'lessonId']
  )
  if (lessonMatch) {
    const { courseId } = lessonMatch
    return {
      backHref: `/courses/${courseId}`,
      backLabel: 'Course',
      title: 'Lesson',
      breadcrumbs: [
        { label: 'Courses', href: '/courses' },
        { label: 'Course', href: `/courses/${courseId}` },
        { label: 'Lesson' },
      ],
    }
  }

  const finalProjectMatch = matchPath(
    path,
    /^\/courses\/([^/]+)\/final-project$/,
    ['courseId']
  )
  if (finalProjectMatch) {
    const { courseId } = finalProjectMatch
    return {
      backHref: `/courses/${courseId}`,
      backLabel: 'Course',
      title: 'Final project',
      breadcrumbs: [
        { label: 'Courses', href: '/courses' },
        { label: 'Course', href: `/courses/${courseId}` },
        { label: 'Final project' },
      ],
    }
  }

  const courseMatch = matchPath(path, /^\/courses\/([^/]+)$/, ['courseId'])
  if (courseMatch) {
    return {
      backHref: '/courses',
      backLabel: 'Courses',
      title: 'Course',
      breadcrumbs: [
        { label: 'Courses', href: '/courses' },
        { label: 'Course' },
      ],
    }
  }

  if (path === '/admin/courses/new') {
    return {
      backHref: '/admin/courses',
      backLabel: 'Courses',
      title: 'New course',
      breadcrumbs: [
        { label: 'Admin', href: '/admin' },
        { label: 'Courses', href: '/admin/courses' },
        { label: 'New course' },
      ],
    }
  }

  const adminCourseMatch = matchPath(
    path,
    /^\/admin\/courses\/([^/]+)$/,
    ['courseId']
  )
  if (adminCourseMatch) {
    return {
      backHref: '/admin/courses',
      backLabel: 'Courses',
      title: 'Edit course',
      breadcrumbs: [
        { label: 'Admin', href: '/admin' },
        { label: 'Courses', href: '/admin/courses' },
        { label: 'Edit course' },
      ],
    }
  }

  const adminUserMatch = matchPath(path, /^\/admin\/users\/([^/]+)$/, [
    'userId',
  ])
  if (adminUserMatch) {
    return {
      backHref: '/admin/users',
      backLabel: 'Users',
      title: 'User',
      breadcrumbs: [
        { label: 'Admin', href: '/admin' },
        { label: 'Users', href: '/admin/users' },
        { label: 'User' },
      ],
    }
  }

  const adminFinalProjectMatch = matchPath(
    path,
    /^\/admin\/final-projects\/([^/]+)$/,
    ['courseId']
  )
  if (adminFinalProjectMatch) {
    return {
      backHref: '/admin/final-projects',
      backLabel: 'Final projects',
      title: 'Course submissions',
      breadcrumbs: [
        { label: 'Admin', href: '/admin' },
        { label: 'Final projects', href: '/admin/final-projects' },
        { label: 'Submissions' },
      ],
    }
  }

  if (path.startsWith('/admin/')) {
    const section = path.split('/')[2] ?? ''
    const sectionLabels: Record<string, { label: string; href: string }> = {
      courses: { label: 'Courses', href: '/admin/courses' },
      users: { label: 'Users', href: '/admin/users' },
      enrollments: { label: 'Enrollments', href: '/admin/enrollments' },
      settings: { label: 'Settings', href: '/admin/settings' },
      'final-projects': {
        label: 'Final projects',
        href: '/admin/final-projects',
      },
    }
    const sectionMeta = sectionLabels[section]
    if (sectionMeta) {
      return {
        backHref: sectionMeta.href,
        backLabel: sectionMeta.label,
        breadcrumbs: [
          { label: 'Admin', href: '/admin' },
          { label: sectionMeta.label },
        ],
      }
    }
    return {
      backHref: fallback,
      backLabel: 'Admin',
      breadcrumbs: [{ label: 'Admin', href: '/admin' }],
    }
  }

  if (path.startsWith('/')) {
    const segments = path.split('/').filter(Boolean)
    const parentPath =
      segments.length > 1 ? `/${segments.slice(0, -1).join('/')}` : fallback
    const parentLabel =
      segments.length > 1
        ? segments[segments.length - 2]
            .replace(/-/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase())
        : 'Dashboard'

    return {
      backHref: parentPath,
      backLabel: parentLabel,
      breadcrumbs: segments.map((seg, i) => ({
        label: seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        href:
          i < segments.length - 1
            ? `/${segments.slice(0, i + 1).join('/')}`
            : undefined,
      })),
    }
  }

  return {
    backHref: null,
    backLabel: 'Back',
    breadcrumbs: [],
  }
}

export function mergeBackNavigation(
  base: BackNavigationState | null,
  override: Partial<BackNavigationState> | null,
  pathname: string
): BackNavigationState | null {
  if (!base && !override) return null

  const fallbackForPath = getFallbackForPath(pathname)

  const merged: BackNavigationState = {
    backHref:
      override?.backHref !== undefined
        ? override.backHref
        : (base?.backHref ?? null),
    backLabel: override?.backLabel ?? base?.backLabel ?? 'Back',
    title: override?.title !== undefined ? override.title : base?.title,
    breadcrumbs:
      override?.breadcrumbs !== undefined
        ? override.breadcrumbs
        : (base?.breadcrumbs ?? []),
  }

  if (!merged.backHref) {
    merged.backHref = fallbackForPath
  }

  return merged
}
