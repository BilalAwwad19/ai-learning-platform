/**
 * Post-completion next-lesson recommendation (read-only).
 * DO NOT DUPLICATE LOGIC HERE — uses lib/tutor/recommendation.ts only.
 */
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getNextRecommendedLesson } from "@/lib/tutor/recommendation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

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

  const recommendation = await getNextRecommendedLesson(user.id, lessonId)
  return NextResponse.json({ recommendation })
}

