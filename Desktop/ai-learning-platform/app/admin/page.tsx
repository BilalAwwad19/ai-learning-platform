import Link from 'next/link'
import {
  BookOpen,
  GraduationCap,
  Layers,
  Settings,
  UserPlus,
  Users,
} from 'lucide-react'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  fetchAdminCourses,
  fetchAdminEnrollments,
  fetchAdminPlatformStats,
  fetchAdminProfiles,
} from '@/lib/admin-data'
import { createClient } from '@/lib/supabase/server'

export default async function AdminOverviewPage() {
  const supabase = await createClient()

  const [statsResult, courses, profiles, enrollments] = await Promise.all([
    fetchAdminPlatformStats(supabase),
    fetchAdminCourses(supabase),
    fetchAdminProfiles(supabase),
    fetchAdminEnrollments(supabase),
  ])

  const stats = statsResult.data

  const statCards = [
    {
      label: 'Total users',
      value: stats.totalUsers,
      sub: `${stats.totalStudents} students · ${stats.totalAdmins} admins`,
      href: '/admin/users',
      icon: Users,
    },
    {
      label: 'Courses',
      value: stats.totalCourses,
      sub: `${stats.totalLessons} lessons`,
      href: '/admin/courses',
      icon: BookOpen,
    },
    {
      label: 'Enrollments',
      value: stats.totalEnrollments,
      sub: 'Active course seats',
      href: '/admin/users',
      icon: UserPlus,
    },
    {
      label: 'Active students',
      value: stats.totalStudents,
      sub: 'Learner accounts',
      href: '/admin/users',
      icon: GraduationCap,
    },
    {
      label: 'Modules & lessons',
      value: stats.totalLessons,
      sub: 'Across all courses',
      href: '/admin/courses',
      icon: Layers,
    },
  ]

  return (
    <DashboardPageShell
      title="Control Panel"
      description="Platform overview and content management"
      showBack={false}
      className="space-y-8"
      actions={
        <Button variant="outline" asChild>
          <Link href="/admin/settings">
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {statCards.map((stat) => (
          <Card key={stat.label} className="hover:border-primary/30 transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <stat.icon className="w-4 h-4 shrink-0" />
                {stat.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold tabular-nums">{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
              <Button variant="link" className="px-0 mt-2 h-auto text-xs" asChild>
                <Link href={stat.href}>View details</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button asChild>
              <Link href="/admin/courses/new">Create course</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/users">Manage users</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/courses">Edit curriculum</Link>
            </Button>
          </CardContent>
        </Card>
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Catalog snapshot</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              {courses.data.length} course{courses.data.length === 1 ? '' : 's'} ·{' '}
              {profiles.data.length} profile{profiles.data.length === 1 ? '' : 's'} ·{' '}
              {enrollments.data.length} enrollment
              {enrollments.data.length === 1 ? '' : 's'}
            </p>
            <p>
              Use the Courses section to build modules and lessons. User roles and
              enrollments are managed under Users.
            </p>
          </CardContent>
        </Card>
      </div>

      {(statsResult.error ||
        courses.error ||
        profiles.error ||
        enrollments.error) && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          Some analytics could not be loaded. Check Supabase RLS policies for admin
          access.
        </p>
      )}
    </DashboardPageShell>
  )
}
