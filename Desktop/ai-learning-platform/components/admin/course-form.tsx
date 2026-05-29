'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  createCourseAction,
  updateCourseAction,
} from '@/lib/admin-actions'
import { notify } from '@/lib/notify'

type CourseFormProps = {
  mode: 'create' | 'edit'
  courseId?: string
  initialTitle?: string
  initialDescription?: string
}

export function CourseForm({
  mode,
  courseId,
  initialTitle = '',
  initialDescription = '',
}: CourseFormProps) {
  const router = useRouter()
  const [title, setTitle] = useState(initialTitle)
  const [description, setDescription] = useState(initialDescription)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const result =
      mode === 'create'
        ? await createCourseAction({ title, description })
        : await updateCourseAction({
            courseId: courseId!,
            title,
            description,
          })

    if (!result.success) {
      const msg = result.error ?? 'Something went wrong'
      setError(msg)
      notify.error('Could not save course', msg)
      setIsLoading(false)
      return
    }

    notify.success(mode === 'create' ? 'Course created' : 'Course updated')

    if (mode === 'create' && 'courseId' in result && result.courseId) {
      router.push(`/admin/courses/${result.courseId}`)
    } else if (mode === 'edit') {
      setIsLoading(false)
      router.refresh()
      return
    } else {
      router.push('/admin/courses')
    }
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="Introduction to Python"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          placeholder="What students will learn..."
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={isLoading}>
          {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {mode === 'create' ? 'Create course' : 'Save changes'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isLoading}
          onClick={() => router.back()}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
