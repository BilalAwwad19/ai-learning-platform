import { createClient } from '@/lib/supabase/server'
import { getPostLoginPath } from '@/lib/auth-redirect'
import { ensureUserProfile, getUserRole } from '@/lib/profiles'
import { NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'

/**
 * Handles email confirmation links from Supabase
 * (token_hash + type query params).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next')

  if (!tokenHash || !type) {
    return NextResponse.redirect(
      `${origin}/login?error=auth_callback_error&message=missing_token`
    )
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  })

  if (error) {
    console.error('[auth/confirm] verifyOtp failed:', error.message)
    return NextResponse.redirect(
      `${origin}/login?error=auth_callback_error&message=${encodeURIComponent(error.message)}`
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`)
  }

  await ensureUserProfile(supabase, user)
  const role = await getUserRole(supabase, user.id)
  const destination = getPostLoginPath(role, next)

  return NextResponse.redirect(`${origin}${destination}`)
}
