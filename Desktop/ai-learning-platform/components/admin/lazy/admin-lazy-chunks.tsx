'use client'

import dynamic from 'next/dynamic'
import {
  AdminCurriculumSkeleton,
  AdminSectionSkeleton,
  AdminSettingsSkeleton,
} from '@/components/admin/lazy/admin-section-skeleton'
export const LazyAdminSettingsPanel = dynamic(
  () =>
    import('@/components/admin/admin-settings-panel').then((m) => ({
      default: m.AdminSettingsPanel,
    })),
  { loading: () => <AdminSettingsSkeleton /> }
)

export const LazyCourseCurriculumEditor = dynamic(
  () =>
    import('@/components/admin/course-curriculum-editor').then((m) => ({
      default: m.CourseCurriculumEditor,
    })),
  { loading: () => <AdminCurriculumSkeleton /> }
)

export const LazyUsersManager = dynamic(
  () =>
    import('@/components/admin/users-manager').then((m) => ({
      default: m.UsersManager,
    })),
  { loading: () => <AdminSectionSkeleton rows={6} /> }
)

export const LazyCoursesManager = dynamic(
  () =>
    import('@/components/admin/courses-manager').then((m) => ({
      default: m.CoursesManager,
    })),
  { loading: () => <AdminSectionSkeleton rows={5} /> }
)

export const LazyFinalProjectsAdminView = dynamic(
  () =>
    import('@/components/admin/final-projects-admin-view').then((m) => ({
      default: m.FinalProjectsAdminView,
    })),
  { loading: () => <AdminSectionSkeleton rows={8} /> }
)

export const LazySubmissionReviewPanel = dynamic(
  () =>
    import('@/components/admin/submission-review-panel').then((m) => ({
      default: m.SubmissionReviewPanel,
    })),
  { loading: () => <AdminSectionSkeleton rows={5} /> }
)
