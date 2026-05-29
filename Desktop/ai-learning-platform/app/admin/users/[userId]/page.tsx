import { notFound } from 'next/navigation'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { UserEnrollmentsPanel } from '@/components/admin/user-enrollments-panel'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  fetchAdminProfileById,
  fetchAdminUserEnrollments,
  fetchAdminUserProgress,
} from '@/lib/admin-data'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'

function formatDate(value?: string | null) {
  if (!value) return '—'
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

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>
}) {
  const { userId } = await params
  const supabase = await createClient()

  const [profileResult, enrollmentsResult, progressResult] = await Promise.all([
    fetchAdminProfileById(supabase, userId),
    fetchAdminUserEnrollments(supabase, userId),
    fetchAdminUserProgress(supabase, userId),
  ])

  const profile = profileResult.data
  if (!profile) {
    notFound()
  }

  const completedCount = progressResult.data.filter((p) => p.completed).length
  const displayName = profile.full_name || profile.email || 'User'

  return (
    <DashboardPageShell
      title={displayName}
      description={profile.email || profile.id}
      backHref="/admin/users"
      backLabel="Users"
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Users', href: '/admin/users' },
        { label: displayName },
      ]}
      className="space-y-8"
    >
      <div className="grid gap-4 sm:grid-cols-3 max-w-2xl">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Role</CardTitle>
          </CardHeader>
          <CardContent>
            <span
              className={cn(
                'text-xs font-medium px-2 py-1 rounded-full capitalize',
                profile.role === 'admin'
                  ? 'bg-primary/10 text-primary'
                  : 'bg-secondary text-secondary-foreground'
              )}
            >
              {profile.role}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Joined</CardTitle>
          </CardHeader>
          <CardContent className="text-sm font-medium">
            {formatDate(profile.created_at)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Lessons completed
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {completedCount}
          </CardContent>
        </Card>
      </div>

      <UserEnrollmentsPanel
        userId={userId}
        enrollments={enrollmentsResult.data}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Lesson progress</CardTitle>
        </CardHeader>
        <CardContent>
          {progressResult.error && (
            <p className="text-sm text-destructive mb-3">{progressResult.error}</p>
          )}
          {progressResult.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No progress recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Lesson</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {progressResult.data.map((row) => (
                    <tr key={row.lesson_id} className="border-b last:border-0">
                      <td className="py-2 pr-4">
                        {row.lesson_title || row.lesson_id}
                      </td>
                      <td className="py-2 pr-4">
                        {row.completed ? 'Completed' : 'In progress'}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {formatDate(row.completed_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardPageShell>
  )
}
