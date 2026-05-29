import { NextResponse } from 'next/server'

/** Stable codes for logs, monitoring, and clients — avoid branching on message text */
export const TUTOR_ERROR_CODES = {
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  USER_ID_MISMATCH: 'USER_ID_MISMATCH',
  BODY_PARSE_FAILED: 'BODY_PARSE_FAILED',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  LESSON_NOT_FOUND: 'LESSON_NOT_FOUND',
  NOT_ENROLLED: 'NOT_ENROLLED',
  INVALID_STEP: 'INVALID_STEP',
  TUTOR_ALREADY_COMPLETED: 'TUTOR_ALREADY_COMPLETED',
  STEP_MISMATCH: 'STEP_MISMATCH',
  STEP_LOCKED: 'STEP_LOCKED',
  PERSIST_USER_MESSAGE_FAILED: 'PERSIST_USER_MESSAGE_FAILED',
  PERSIST_ASSISTANT_FAILED: 'PERSIST_ASSISTANT_FAILED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const

export type TutorErrorCode = (typeof TUTOR_ERROR_CODES)[keyof typeof TUTOR_ERROR_CODES]

/** Structured tutor API errors — client must treat `error === true` as failure */
export type TutorApiErrorJson = {
  error: true
  message: string
  code: TutorErrorCode
  expected_step?: number
}

export function tutorErrorResponse(
  status: number,
  code: TutorErrorCode,
  message: string,
  extras?: { expected_step?: number }
): NextResponse<TutorApiErrorJson> {
  const body: TutorApiErrorJson = {
    error: true,
    message,
    code,
    ...(extras?.expected_step !== undefined ? { expected_step: extras.expected_step } : {}),
  }
  return NextResponse.json(body, { status })
}
