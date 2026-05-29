/**
 * DO NOT DUPLICATE LOGIC HERE.
 * @deprecated Mistake tracking runs inside POST /api/tutor/session (session-engine).
 * GET is read-only compatibility for weak-concept queries.
 */
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWeakConcepts } from "@/lib/tutor/mistakes-manager"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const DEPRECATION_HEADERS = {
  Deprecation: "true",
  Link: '</api/tutor/session>; rel="successor-version"',
} as const

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: true, message: "Unauthenticated" }, { status: 401 })
  }

  const lessonId = request.nextUrl.searchParams.get("lessonId") ?? ""
  if (!lessonId) {
    return NextResponse.json(
      { error: true, message: "lessonId is required" },
      { status: 400 }
    )
  }

  const weakConcepts = await getWeakConcepts(supabase, user.id, lessonId)
  return NextResponse.json(
    { weakConcepts, deprecated: true },
    { headers: DEPRECATION_HEADERS }
  )
}

/** @deprecated Use POST /api/tutor/session — mistakes are recorded during evaluation. */
export async function POST() {
  return NextResponse.json(
    {
      error: true,
      message:
        "POST /api/tutor/mistakes is removed. Submit answers via POST /api/tutor/session instead.",
      migrateTo: "/api/tutor/session",
    },
    { status: 410, headers: DEPRECATION_HEADERS }
  )
}
