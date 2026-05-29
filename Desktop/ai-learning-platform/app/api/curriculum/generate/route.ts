import { NextRequest, NextResponse } from 'next/server'

import {
  CurriculumValidationError,
  generateLessonFromBook,
  validateLesson,
  writeLessonToSupabase,
} from '@/lib/curriculum'
import { createClient } from '@/lib/supabase/server'
import { verifyAdminAccess } from '@/lib/rbac'
import type { CurriculumGenerateReport } from '@/lib/curriculum/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type GenerateBody = {
  lessonId?: string
  rawText?: string
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<CurriculumGenerateReport>> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          lessonId: '',
          validation: { ok: false, errors: ['Unauthenticated'], warnings: [] },
          error: 'Sign in required.',
        },
        { status: 401 }
      )
    }

    const isAdmin = await verifyAdminAccess(supabase)
    if (!isAdmin) {
      return NextResponse.json(
        {
          success: false,
          lessonId: '',
          validation: { ok: false, errors: ['Forbidden'], warnings: [] },
          error: 'Admin access required to generate curriculum.',
        },
        { status: 403 }
      )
    }

    let body: GenerateBody
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        {
          success: false,
          lessonId: '',
          validation: { ok: false, errors: ['Invalid JSON body'], warnings: [] },
          error: 'Request body must be valid JSON.',
        },
        { status: 400 }
      )
    }

    const lessonId = typeof body.lessonId === 'string' ? body.lessonId.trim() : ''
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : ''

    if (!lessonId) {
      return NextResponse.json(
        {
          success: false,
          lessonId: '',
          validation: { ok: false, errors: ['lessonId is required'], warnings: [] },
          error: 'lessonId is required.',
        },
        { status: 400 }
      )
    }

    if (!rawText || rawText.length < 80) {
      return NextResponse.json(
        {
          success: false,
          lessonId,
          validation: {
            ok: false,
            errors: ['rawText must be at least 80 characters'],
            warnings: [],
          },
          error: 'rawText is too short to generate curriculum.',
        },
        { status: 400 }
      )
    }

    const { data: lessonRow, error: lessonError } = await supabase
      .from('lessons')
      .select('id, title')
      .eq('id', lessonId)
      .maybeSingle()

    if (lessonError || !lessonRow) {
      return NextResponse.json(
        {
          success: false,
          lessonId,
          validation: { ok: false, errors: ['Lesson not found'], warnings: [] },
          error: 'Lesson not found.',
        },
        { status: 404 }
      )
    }

    let generated
    try {
      generated = generateLessonFromBook(rawText)
    } catch (e) {
      if (e instanceof CurriculumValidationError) {
        return NextResponse.json(
          {
            success: false,
            lessonId,
            validation: e.validation,
            error: e.message,
          },
          { status: 422 }
        )
      }
      throw e
    }

    const validation = validateLesson(generated)
    if (!validation.ok) {
      return NextResponse.json(
        {
          success: false,
          lessonId,
          validation,
          error: 'Validation failed — nothing written to the database.',
        },
        { status: 422 }
      )
    }

    const writeResult = await writeLessonToSupabase(
      supabase,
      generated,
      lessonId
    )

    return NextResponse.json({
      success: true,
      lessonId,
      validation,
      sectionsWritten: writeResult.sectionsWritten,
      deletedPrevious: writeResult.deletedPrevious,
      lessonTitle: generated.title,
      keyTermCount: generated.keyTerms.length,
      quizQuestionCount: generated.quizQuestions.length,
    })
  } catch (error) {
    console.error('[api/curriculum/generate]', error)
    const message =
      error instanceof Error ? error.message : 'Unexpected server error'
    return NextResponse.json(
      {
        success: false,
        lessonId: '',
        validation: { ok: false, errors: [message], warnings: [] },
        error: message,
      },
      { status: 500 }
    )
  }
}
