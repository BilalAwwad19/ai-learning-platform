'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
  createLessonAction,
  createModuleAction,
  deleteLessonAction,
  deleteModuleAction,
  reorderLessonsAction,
  reorderModulesAction,
  updateLessonAction,
  updateModuleAction,
} from '@/lib/admin-actions'
import { notify } from '@/lib/notify'
import type { CourseWithModules, ModuleWithLessons } from '@/lib/types'

type ModuleFormState = {
  open: boolean
  mode: 'create' | 'edit'
  moduleId?: string
  title: string
  order_index: number
}

type LessonFormState = {
  open: boolean
  mode: 'create' | 'edit'
  moduleId: string
  lessonId?: string
  title: string
  order_index: number
}

function sortModules(modules: ModuleWithLessons[]) {
  return [...modules].sort((a, b) => a.order_index - b.order_index)
}

export function CourseCurriculumEditor({
  course,
}: {
  course: CourseWithModules
}) {
  const router = useRouter()
  const courseId = course.id

  const modules = useMemo(
    () =>
      sortModules(course.modules).map((mod) => ({
        ...mod,
        lessons: [...mod.lessons].sort((a, b) => a.order_index - b.order_index),
      })),
    [course.modules]
  )

  const [error, setError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const [moduleForm, setModuleForm] = useState<ModuleFormState>({
    open: false,
    mode: 'create',
    title: '',
    order_index: modules.length,
  })

  const [lessonForm, setLessonForm] = useState<LessonFormState>({
    open: false,
    mode: 'create',
    moduleId: '',
    title: '',
    order_index: 0,
  })

  const refresh = () => router.refresh()

  const openCreateModule = () => {
    setModuleForm({
      open: true,
      mode: 'create',
      title: '',
      order_index: modules.length,
    })
    setError(null)
  }

  const openEditModule = (mod: ModuleWithLessons) => {
    setModuleForm({
      open: true,
      mode: 'edit',
      moduleId: mod.id,
      title: mod.title,
      order_index: mod.order_index,
    })
    setError(null)
  }

  const openCreateLesson = (moduleId: string, lessonCount: number) => {
    setLessonForm({
      open: true,
      mode: 'create',
      moduleId,
      title: '',
      order_index: lessonCount,
    })
    setError(null)
  }

  const openEditLesson = (
    mod: ModuleWithLessons,
    lesson: ModuleWithLessons['lessons'][0]
  ) => {
    setLessonForm({
      open: true,
      mode: 'edit',
      moduleId: mod.id,
      lessonId: lesson.id,
      title: lesson.title,
      order_index: lesson.order_index,
    })
    setError(null)
  }

  const handleModuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusyKey('module-form')
    setError(null)

    const result =
      moduleForm.mode === 'create'
        ? await createModuleAction({
            courseId,
            title: moduleForm.title,
            order_index: moduleForm.order_index,
          })
        : await updateModuleAction({
            courseId,
            moduleId: moduleForm.moduleId!,
            title: moduleForm.title,
            order_index: moduleForm.order_index,
          })

    setBusyKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to save module')
      return
    }

    setModuleForm((s) => ({ ...s, open: false }))
    notify.success(
      moduleForm.mode === 'create' ? 'Module added' : 'Module updated'
    )
    refresh()
  }

  const handleLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusyKey('lesson-form')
    setError(null)

    const result =
      lessonForm.mode === 'create'
        ? await createLessonAction({
            courseId,
            moduleId: lessonForm.moduleId,
            title: lessonForm.title,
            order_index: lessonForm.order_index,
          })
        : await updateLessonAction({
            courseId,
            moduleId: lessonForm.moduleId,
            lessonId: lessonForm.lessonId!,
            title: lessonForm.title,
            order_index: lessonForm.order_index,
          })

    setBusyKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to save lesson')
      return
    }

    setLessonForm((s) => ({ ...s, open: false }))
    notify.success(
      lessonForm.mode === 'create' ? 'Lesson added' : 'Lesson updated'
    )
    refresh()
  }

  const moveModule = async (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1
    if (target < 0 || target >= modules.length) return

    const ids = modules.map((m) => m.id)
    ;[ids[index], ids[target]] = [ids[target], ids[index]]

    setBusyKey(`module-move-${modules[index].id}`)
    setError(null)
    const result = await reorderModulesAction(courseId, ids)
    setBusyKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to reorder modules')
      return
    }
    refresh()
  }

  const moveLesson = async (
    mod: ModuleWithLessons,
    lessonIndex: number,
    direction: 'up' | 'down'
  ) => {
    const target = direction === 'up' ? lessonIndex - 1 : lessonIndex + 1
    if (target < 0 || target >= mod.lessons.length) return

    const ids = mod.lessons.map((l) => l.id)
    ;[ids[lessonIndex], ids[target]] = [ids[target], ids[lessonIndex]]

    setBusyKey(`lesson-move-${mod.lessons[lessonIndex].id}`)
    setError(null)
    const result = await reorderLessonsAction(courseId, mod.id, ids)
    setBusyKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to reorder lessons')
      return
    }
    refresh()
  }

  const handleDeleteModule = async (moduleId: string) => {
    setBusyKey(`delete-module-${moduleId}`)
    setError(null)
    const result = await deleteModuleAction(courseId, moduleId)
    setBusyKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to delete module')
      return
    }
    refresh()
  }

  const handleDeleteLesson = async (moduleId: string, lessonId: string) => {
    setBusyKey(`delete-lesson-${lessonId}`)
    setError(null)
    const result = await deleteLessonAction(courseId, moduleId, lessonId)
    setBusyKey(null)
    if (!result.success) {
      setError(result.error ?? 'Failed to delete lesson')
      return
    }
    refresh()
  }

  const lessonCount = modules.reduce((sum, m) => sum + m.lessons.length, 0)

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
          <CardTitle className="text-lg">
            Curriculum ({modules.length} module{modules.length === 1 ? '' : 's'},{' '}
            {lessonCount} lesson{lessonCount === 1 ? '' : 's'})
          </CardTitle>
          <Button type="button" size="sm" onClick={openCreateModule}>
            <Plus className="w-4 h-4 mr-1" />
            Add module
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          {modules.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No modules yet. Add a module to start building this course.
            </p>
          ) : (
            modules.map((mod, moduleIndex) => (
              <div
                key={mod.id}
                className="rounded-lg border border-border overflow-hidden"
              >
                <div className="flex flex-wrap items-center gap-2 justify-between bg-muted/40 px-4 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs text-muted-foreground font-mono shrink-0">
                      #{mod.order_index}
                    </span>
                    <h3 className="font-semibold truncate">{mod.title}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={
                        moduleIndex === 0 ||
                        busyKey === `module-move-${mod.id}`
                      }
                      onClick={() => moveModule(moduleIndex, 'up')}
                      aria-label="Move module up"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={
                        moduleIndex === modules.length - 1 ||
                        busyKey === `module-move-${mod.id}`
                      }
                      onClick={() => moveModule(moduleIndex, 'down')}
                      aria-label="Move module down"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEditModule(mod)}
                    >
                      <Pencil className="w-4 h-4" />
                      <span className="sr-only">Edit module</span>
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={busyKey === `delete-module-${mod.id}`}
                        >
                          {busyKey === `delete-module-${mod.id}` ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4 text-destructive" />
                          )}
                          <span className="sr-only">Delete module</span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete module?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This deletes &quot;{mod.title}&quot; and all{' '}
                            {mod.lessons.length} lesson
                            {mod.lessons.length === 1 ? '' : 's'} inside it.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDeleteModule(mod.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete module
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>

                <div className="px-4 py-3 space-y-2">
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        openCreateLesson(mod.id, mod.lessons.length)
                      }
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Add lesson
                    </Button>
                  </div>

                  {mod.lessons.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-2">
                      No lessons in this module.
                    </p>
                  ) : (
                    <ul className="divide-y rounded-md border">
                      {mod.lessons.map((lesson, lessonIndex) => (
                        <li
                          key={lesson.id}
                          className="flex flex-wrap items-center gap-2 justify-between px-3 py-2 text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs text-muted-foreground font-mono mr-2">
                              #{lesson.order_index}
                            </span>
                            <span className="font-medium">{lesson.title}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              disabled={
                                lessonIndex === 0 ||
                                busyKey === `lesson-move-${lesson.id}`
                              }
                              onClick={() =>
                                moveLesson(mod, lessonIndex, 'up')
                              }
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              disabled={
                                lessonIndex === mod.lessons.length - 1 ||
                                busyKey === `lesson-move-${lesson.id}`
                              }
                              onClick={() =>
                                moveLesson(mod, lessonIndex, 'down')
                              }
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => openEditLesson(mod, lesson)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  disabled={
                                    busyKey === `delete-lesson-${lesson.id}`
                                  }
                                >
                                  {busyKey === `delete-lesson-${lesson.id}` ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                  )}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete lesson?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Remove &quot;{lesson.title}&quot; from this
                                    module.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() =>
                                      handleDeleteLesson(mod.id, lesson.id)
                                    }
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog
        open={moduleForm.open}
        onOpenChange={(open) => setModuleForm((s) => ({ ...s, open }))}
      >
        <DialogContent>
          <form onSubmit={handleModuleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {moduleForm.mode === 'create' ? 'Add module' : 'Edit module'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="module-title">Title</Label>
                <Input
                  id="module-title"
                  value={moduleForm.title}
                  onChange={(e) =>
                    setModuleForm((s) => ({ ...s, title: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="module-order">Order index</Label>
                <Input
                  id="module-order"
                  type="number"
                  min={0}
                  value={moduleForm.order_index}
                  onChange={(e) =>
                    setModuleForm((s) => ({
                      ...s,
                      order_index: parseInt(e.target.value, 10) || 0,
                    }))
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModuleForm((s) => ({ ...s, open: false }))}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busyKey === 'module-form'}>
                {busyKey === 'module-form' && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Save module
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={lessonForm.open}
        onOpenChange={(open) => setLessonForm((s) => ({ ...s, open }))}
      >
        <DialogContent className="max-w-lg">
          <form onSubmit={handleLessonSubmit}>
            <DialogHeader>
              <DialogTitle>
                {lessonForm.mode === 'create' ? 'Add lesson' : 'Edit lesson'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="lesson-title">Title</Label>
                <Input
                  id="lesson-title"
                  value={lessonForm.title}
                  onChange={(e) =>
                    setLessonForm((s) => ({ ...s, title: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lesson-order">Order index</Label>
                <Input
                  id="lesson-order"
                  type="number"
                  min={0}
                  value={lessonForm.order_index}
                  onChange={(e) =>
                    setLessonForm((s) => ({
                      ...s,
                      order_index: parseInt(e.target.value, 10) || 0,
                    }))
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLessonForm((s) => ({ ...s, open: false }))}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busyKey === 'lesson-form'}>
                {busyKey === 'lesson-form' && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Save lesson
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
