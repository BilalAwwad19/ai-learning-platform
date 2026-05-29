'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import type { AdminEnrollmentRow } from '@/lib/admin-data'
import { deleteEnrollmentAction } from '@/lib/admin-actions'

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return value
  }
}

export function UserEnrollmentsPanel({
  userId,
  enrollments,
}: {
  userId: string
  enrollments: AdminEnrollmentRow[]
}) {
  const router = useRouter()
  const [removingKey, setRemovingKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleRemove = async (courseId: string) => {
    const key = `${userId}-${courseId}`
    setRemovingKey(key)
    setError(null)
    const result = await deleteEnrollmentAction(userId, courseId)
    setRemovingKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to remove enrollment')
      return
    }
    router.refresh()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Course enrollments</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
            {error}
          </p>
        )}
        {enrollments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Not enrolled in any courses.</p>
        ) : (
          <ul className="divide-y">
            {enrollments.map((row) => {
              const key = `${row.user_id}-${row.course_id}`
              return (
                <li
                  key={key}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium">{row.course_title || row.course_id}</p>
                    <p className="text-xs text-muted-foreground">
                      Enrolled {formatDate(row.enrolled_at)}
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={removingKey === key}
                      >
                        {removingKey === key ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4 text-destructive" />
                        )}
                        <span className="sr-only">Remove enrollment</span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remove from course?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This removes the user&apos;s enrollment in &quot;
                          {row.course_title}&quot;. Their lesson progress is kept.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleRemove(row.course_id)}
                        >
                          Remove
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
