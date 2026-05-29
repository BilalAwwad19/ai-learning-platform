import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminAppPath, isStudentAppPath } from '@/lib/admin-routes'
import { getPostLoginPath } from '@/lib/auth-redirect'
import { ensureUserProfile, getUserRole, isAdminRole } from '@/lib/profiles'

const AUTH_ROUTES = ['/login', '/signup']
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/courses',
  '/progress',
  '/settings',
  '/my-courses',
  '/admin',
]

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function isAuthPath(pathname: string): boolean {
  return AUTH_ROUTES.includes(pathname)
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  if (user && isProtectedPath(pathname)) {
    await ensureUserProfile(supabase, user)
  }

  if (!user && isProtectedPath(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.searchParams.set('redirect', pathname)
    return NextResponse.redirect(url)
  }

  if (user && (isAdminAppPath(pathname) || isStudentAppPath(pathname))) {
    const role = await getUserRole(supabase, user.id)

    if (isAdminAppPath(pathname) && !isAdminRole(role)) {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }

    if (isStudentAppPath(pathname) && isAdminRole(role)) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin'
      return NextResponse.redirect(url)
    }
  }

  if (user && isAuthPath(pathname)) {
    const role = await getUserRole(supabase, user.id)
    const url = request.nextUrl.clone()
    url.pathname = getPostLoginPath(
      role,
      request.nextUrl.searchParams.get('redirect')
    )
    url.search = ''
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
