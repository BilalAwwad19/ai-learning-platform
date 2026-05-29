'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, Users } from 'lucide-react'
import { AdminTableToolbar } from '@/components/admin-table-toolbar'
import { EmptyStateCard } from '@/components/empty-state-card'
import { useClientTable } from '@/hooks/use-client-table'
import { notify } from '@/lib/notify'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { AdminProfileRow } from '@/lib/admin-data'
import { updateUserRoleAction } from '@/lib/admin-actions'
import type { UserRole } from '@/lib/types'
import { cn } from '@/lib/utils'

function formatDate(value?: string) {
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

export function UsersManager({ users }: { users: AdminProfileRow[] }) {
  const router = useRouter()
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const table = useClientTable(users, {
    pageSize: 10,
    searchFn: (user, q) =>
      (user.full_name ?? '').toLowerCase().includes(q) ||
      (user.email ?? '').toLowerCase().includes(q) ||
      user.role.toLowerCase().includes(q),
  })

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setUpdatingId(userId)
    setError(null)
    const result = await updateUserRoleAction(userId, role)
    setUpdatingId(null)
    if (!result.success) {
      const msg = result.error ?? 'Failed to update role'
      setError(msg)
      notify.error('Could not update role', msg)
      return
    }
    notify.success('User role updated')
    router.refresh()
  }

  if (users.length === 0) {
    return (
      <EmptyStateCard
        icon={Users}
        title="No users found"
        description="Users appear here after they sign up and a profile is created."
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
            {users.length} user{users.length === 1 ? '' : 's'}
          </CardTitle>
          <AdminTableToolbar
            query={table.query}
            onSearchChange={table.setSearch}
            page={table.page}
            totalPages={table.totalPages}
            filteredCount={table.filteredCount}
            totalCount={users.length}
            onPageChange={table.setPage}
            searchPlaceholder="Search users…"
          />
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-4 font-medium">Name</th>
                  <th className="p-4 font-medium">Email</th>
                  <th className="p-4 font-medium">Role</th>
                  <th className="p-4 font-medium whitespace-nowrap">Joined</th>
                  <th className="p-4 font-medium text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {table.paginated.map((profile) => (
                  <tr key={profile.id} className="border-b last:border-0">
                    <td className="p-4 font-medium">
                      {profile.full_name || '—'}
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {profile.email || '—'}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Select
                          value={profile.role}
                          onValueChange={(value) =>
                            handleRoleChange(profile.id, value as UserRole)
                          }
                          disabled={updatingId === profile.id}
                        >
                          <SelectTrigger className="w-[130px] h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="student">Student</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                        {updatingId === profile.id && (
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-muted-foreground whitespace-nowrap">
                      {formatDate(profile.created_at)}
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/admin/users/${profile.id}`}
                        className={cn(
                          'text-primary hover:underline text-sm font-medium'
                        )}
                      >
                        View
                      </Link>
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
