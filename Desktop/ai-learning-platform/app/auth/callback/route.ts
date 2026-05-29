import { createClient } from '@/lib/supabase/server'
import { getPostLoginPath } from '@/lib/auth-redirect'
import { ensureUserProfile, getUserRole } from '@/lib/profiles'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next')

  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type')

  if (tokenHash && type) {
    const confirmUrl = new URL('/auth/confirm', origin)
    confirmUrl.search = request.url.split('?')[1] ?? ''
    return NextResponse.redirect(confirmUrl.toString())
  }

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        await ensureUserProfile(supabase, user)
        const role = await getUserRole(supabase, user.id)
        const destination = getPostLoginPath(role, next)
        return NextResponse.redirect(`${origin}${destination}`)
      }
    }

    console.error('[auth/callback] exchangeCodeForSession failed:', error?.message)
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`)
}
