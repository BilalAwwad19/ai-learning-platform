/**
 * Platform-wide admin settings (browser-local until a settings table exists).
 * Replace load/save adapters with Supabase when persistence is added.
 */

export type LandingPageOption = 'dashboard' | 'courses' | 'home'
export type DefaultCourseVisibility = 'public' | 'enrolled_only'
export type AiResponseLength = 'concise' | 'balanced' | 'detailed'
export type DefaultUserRoleOption = 'student' | 'admin'

export interface PlatformSettings {
  platformName: string
  platformDescription: string
  maintenanceMode: boolean
  defaultLandingPage: LandingPageOption

  allowRegistrations: boolean
  defaultUserRole: DefaultUserRoleOption
  maxUsers: number | null

  allowCoursePublishing: boolean
  defaultCourseVisibility: DefaultCourseVisibility
  lessonOrderByIndex: boolean
  autoEnrollOnFirstVisit: boolean

  aiTutorEnabled: boolean
  aiResponseLength: AiResponseLength
  aiContextMemory: boolean

  platformNotificationsEnabled: boolean
  emailNotificationsEnabled: boolean
  adminAlertsEnabled: boolean

  sessionTimeoutMinutes: number | null
}

export const PLATFORM_SETTINGS_STORAGE_KEY = 'pylearn-admin-platform-settings-v1'

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: 'PyLearn',
  platformDescription: 'AI-powered learning platform for Python and data skills.',
  maintenanceMode: false,
  defaultLandingPage: 'dashboard',

  allowRegistrations: true,
  defaultUserRole: 'student',
  maxUsers: null,

  allowCoursePublishing: true,
  defaultCourseVisibility: 'public',
  lessonOrderByIndex: true,
  autoEnrollOnFirstVisit: false,

  aiTutorEnabled: true,
  aiResponseLength: 'balanced',
  aiContextMemory: true,

  platformNotificationsEnabled: true,
  emailNotificationsEnabled: false,
  adminAlertsEnabled: true,

  sessionTimeoutMinutes: null,
}

function clampMaxUsers(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 1) return null
  return Math.floor(n)
}

function clampSessionTimeout(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 5) return null
  return Math.min(Math.floor(n), 24 * 60)
}

export function parsePlatformSettings(raw: unknown): PlatformSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PLATFORM_SETTINGS }
  }

  const o = raw as Record<string, unknown>
  const landing = o.defaultLandingPage
  const visibility = o.defaultCourseVisibility
  const aiLength = o.aiResponseLength
  const defaultRole = o.defaultUserRole

  return {
    platformName:
      typeof o.platformName === 'string' && o.platformName.trim()
        ? o.platformName.trim()
        : DEFAULT_PLATFORM_SETTINGS.platformName,
    platformDescription:
      typeof o.platformDescription === 'string'
        ? o.platformDescription
        : DEFAULT_PLATFORM_SETTINGS.platformDescription,
    maintenanceMode: Boolean(o.maintenanceMode),
    defaultLandingPage:
      landing === 'courses' || landing === 'home' || landing === 'dashboard'
        ? landing
        : DEFAULT_PLATFORM_SETTINGS.defaultLandingPage,

    allowRegistrations:
      o.allowRegistrations !== undefined
        ? Boolean(o.allowRegistrations)
        : DEFAULT_PLATFORM_SETTINGS.allowRegistrations,
    defaultUserRole:
      defaultRole === 'admin' ? 'admin' : 'student',
    maxUsers: clampMaxUsers(o.maxUsers),

    allowCoursePublishing:
      o.allowCoursePublishing !== undefined
        ? Boolean(o.allowCoursePublishing)
        : DEFAULT_PLATFORM_SETTINGS.allowCoursePublishing,
    defaultCourseVisibility:
      visibility === 'enrolled_only' ? 'enrolled_only' : 'public',
    lessonOrderByIndex:
      o.lessonOrderByIndex !== undefined
        ? Boolean(o.lessonOrderByIndex)
        : DEFAULT_PLATFORM_SETTINGS.lessonOrderByIndex,
    autoEnrollOnFirstVisit: Boolean(o.autoEnrollOnFirstVisit),

    aiTutorEnabled:
      o.aiTutorEnabled !== undefined
        ? Boolean(o.aiTutorEnabled)
        : DEFAULT_PLATFORM_SETTINGS.aiTutorEnabled,
    aiResponseLength:
      aiLength === 'concise' || aiLength === 'detailed' ? aiLength : 'balanced',
    aiContextMemory:
      o.aiContextMemory !== undefined
        ? Boolean(o.aiContextMemory)
        : DEFAULT_PLATFORM_SETTINGS.aiContextMemory,

    platformNotificationsEnabled:
      o.platformNotificationsEnabled !== undefined
        ? Boolean(o.platformNotificationsEnabled)
        : DEFAULT_PLATFORM_SETTINGS.platformNotificationsEnabled,
    emailNotificationsEnabled: Boolean(o.emailNotificationsEnabled),
    adminAlertsEnabled:
      o.adminAlertsEnabled !== undefined
        ? Boolean(o.adminAlertsEnabled)
        : DEFAULT_PLATFORM_SETTINGS.adminAlertsEnabled,

    sessionTimeoutMinutes: clampSessionTimeout(o.sessionTimeoutMinutes),
  }
}

export function loadPlatformSettingsFromStorage(): PlatformSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PLATFORM_SETTINGS }
  }

  try {
    const raw = window.localStorage.getItem(PLATFORM_SETTINGS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PLATFORM_SETTINGS }
    return parsePlatformSettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_PLATFORM_SETTINGS }
  }
}

export function savePlatformSettingsToStorage(settings: PlatformSettings): void {
  if (typeof window === 'undefined') return
  const parsed = parsePlatformSettings(settings)
  window.localStorage.setItem(
    PLATFORM_SETTINGS_STORAGE_KEY,
    JSON.stringify(parsed)
  )
}

export function platformSettingsEqual(
  a: PlatformSettings,
  b: PlatformSettings
): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
