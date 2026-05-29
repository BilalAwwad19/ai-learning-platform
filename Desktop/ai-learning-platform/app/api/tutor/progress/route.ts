/**
 * DO NOT DUPLICATE LOGIC HERE.
 * @deprecated Use GET /api/tutor/session?lessonId=…&maxSteps=… instead.
 * Thin compatibility wrapper — kept for legacy clients only.
 */
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { loadTutorSessionSnapshot } from "@/lib/tutor/session-engine"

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

  const maxStepsRaw = request.nextUrl.searchParams.get("maxSteps")
  const maxSteps = maxStepsRaw ? Math.max(1, Math.floor(Number(maxStepsRaw) || 1)) : 1

  const snapshot = await loadTutorSessionSnapshot(supabase, user.id, lessonId, maxSteps)

  return NextResponse.json(
    {
      progress: snapshot.progress,
      deprecated: true,
      migrateTo: `/api/tutor/session?lessonId=${encodeURIComponent(lessonId)}&maxSteps=${maxSteps}`,
    },
    { headers: DEPRECATION_HEADERS }
  )
}
