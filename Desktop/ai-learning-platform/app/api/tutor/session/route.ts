/**
 * Authoritative tutor session HTTP surface (GET/PATCH/POST).
 * DO NOT DUPLICATE LOGIC HERE — delegate to lib/tutor/session-engine.ts.
 */
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import {
  evaluateTutorSubmission,
  loadTutorSessionSnapshot,
  syncTutorSessionStep,
  type TutorSessionStepInput,
} from "@/lib/tutor/session-engine"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type SessionSubmitBody = {
  lessonId?: string
  maxSteps?: number
  userAnswer?: string
  attemptCount?: number
  responseSpeedMs?: number
  sessionDifficulty?: "basic" | "intermediate" | "advanced"
  recentFeedbacks?: string[]
  step?: TutorSessionStepInput
}

type SessionPatchBody = {
  lessonId?: string
  currentStep?: number
  maxSteps?: number
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: true, message: "Unauthenticated" }, { status: 401 })

  const lessonId = request.nextUrl.searchParams.get("lessonId") ?? ""
  const maxStepsRaw = request.nextUrl.searchParams.get("maxSteps")
  const maxSteps = maxStepsRaw ? Math.max(1, Math.floor(Number(maxStepsRaw) || 1)) : 1

  if (!lessonId) {
    return NextResponse.json({ error: true, message: "lessonId is required" }, { status: 400 })
  }

  const snapshot = await loadTutorSessionSnapshot(supabase, user.id, lessonId, maxSteps)
  return NextResponse.json({
    progress: snapshot.progress,
    session: {
      currentStep: snapshot.currentStep,
      masteryScore: snapshot.masteryScore,
      completed: snapshot.completed,
    },
  })
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: true, message: "Unauthenticated" }, { status: 401 })

  let body: SessionPatchBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: true, message: "Invalid JSON body" }, { status: 400 })
  }

  if (!body.lessonId || !body.currentStep || !body.maxSteps) {
    return NextResponse.json({ error: true, message: "Missing required fields" }, { status: 400 })
  }

  const result = await syncTutorSessionStep(supabase, {
    userId: user.id,
    lessonId: body.lessonId,
    currentStep: Math.max(1, Math.floor(body.currentStep)),
    maxSteps: Math.max(1, Math.floor(body.maxSteps)),
  })

  if (result.error) {
    return NextResponse.json({ error: true, message: result.error.message }, { status: 500 })
  }

  return NextResponse.json({ progress: result.progress })
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: true, message: "Unauthenticated" }, { status: 401 })

  let body: SessionSubmitBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: true, message: "Invalid JSON body" }, { status: 400 })
  }

  if (!body.lessonId || !body.step || !body.userAnswer || !body.maxSteps) {
    return NextResponse.json({ error: true, message: "Missing required fields" }, { status: 400 })
  }

  const result = await evaluateTutorSubmission(supabase, {
    userId: user.id,
    lessonId: body.lessonId,
    maxSteps: Math.max(1, Math.floor(body.maxSteps)),
    step: body.step,
    userAnswer: body.userAnswer,
    attemptCount: Math.max(1, Math.floor(body.attemptCount ?? 1)),
    responseSpeedMs: Math.max(0, Math.floor(body.responseSpeedMs ?? 0)),
    sessionDifficulty: body.sessionDifficulty ?? "basic",
    recentFeedbacks: Array.isArray(body.recentFeedbacks) ? body.recentFeedbacks : [],
  })

  return NextResponse.json(result)
}
