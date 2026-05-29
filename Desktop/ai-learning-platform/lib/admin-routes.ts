/** Student LMS app routes — admins are redirected away from these. */
export const STUDENT_APP_PREFIXES = [
  '/dashboard',
  '/courses',
  '/progress',
  '/settings',
  '/my-courses',
] as const

export function isStudentAppPath(pathname: string): boolean {
  return STUDENT_APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

export function isAdminAppPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}
