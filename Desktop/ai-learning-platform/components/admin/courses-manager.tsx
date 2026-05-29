'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, Loader2, Pencil, Trash2 } from 'lucide-react'
import { AdminTableToolbar } from '@/components/admin-table-toolbar'
import { EmptyStateCard } from '@/components/empty-state-card'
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
import { useClientTable } from '@/hooks/use-client-table'
import { notify } from '@/lib/notify'
import type { AdminCourseRow } from '@/lib/admin-data'
import { deleteCourseAction } from '@/lib/admin-actions'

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

export function CoursesManager({ courses }: { courses: AdminCourseRow[] }) {
  const router = useRouter()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const table = useClientTable(courses, {
    pageSize: 8,
    searchFn: (course, q) =>
      course.title.toLowerCase().includes(q) ||
      (course.description ?? '').toLowerCase().includes(q),
  })

  const handleDelete = async (courseId: string) => {
    setDeletingId(courseId)
    setError(null)
    const result = await deleteCourseAction(courseId)
    setDeletingId(null)
    if (!result.success) {
      const msg = result.error ?? 'Failed to delete course'
      setError(msg)
      notify.error('Could not delete course', msg)
      return
    }
    notify.success('Course deleted')
    router.refresh()
  }

  if (courses.length === 0) {
    return (
      <EmptyStateCard
        icon={BookOpen}
        title="No courses yet"
        description="Create your first course to start building the curriculum."
        action={
          <Button asChild>
            <Link href="/admin/courses/new">Create course</Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}
      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="text-lg">
            {courses.length} course{courses.length === 1 ? '' : 's'}
          </CardTitle>
          <AdminTableToolbar
            query={table.query}
            onSearchChange={table.setSearch}
            page={table.page}
            totalPages={table.totalPages}
            filteredCount={table.filteredCount}
            totalCount={courses.length}
            onPageChange={table.setPage}
            searchPlaceholder="Search courses…"
          />
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-4 font-medium">Title</th>
                  <th className="p-4 font-medium">Description</th>
                  <th className="p-4 font-medium whitespace-nowrap">Created</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {table.paginated.map((course) => (
                  <tr key={course.id} className="border-b last:border-0">
                    <td className="p-4 font-medium align-top">
                      <Link
                        href={`/admin/courses/${course.id}`}
                        className="hover:text-primary hover:underline"
                      >
                        {course.title}
                      </Link>
                    </td>
                    <td className="p-4 text-muted-foreground align-top max-w-md">
                      <span className="line-clamp-2">
                        {course.description || '—'}
                      </span>
                    </td>
                    <td className="p-4 whitespace-nowrap align-top text-muted-foreground">
                      {formatDate(course.created_at)}
                    </td>
                    <td className="p-4 align-top">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild>
                          <Link href={`/admin/courses/${course.id}`}>
                            <Pencil className="w-4 h-4" />
                            <span className="sr-only">Edit</span>
                          </Link>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={deletingId === course.id}
                            >
                              {deletingId === course.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4 text-destructive" />
                              )}
                              <span className="sr-only">Delete</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete course?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete &quot;{course.title}
                                &quot; and its modules and lessons.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(course.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
