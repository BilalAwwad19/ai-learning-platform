'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Loader2, LogOut } from 'lucide-react'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { StudentSettingsPanel } from '@/components/student-settings-panel'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { signOut } from '@/lib/auth'
import { useAccountSettings } from '@/hooks/use-data'

export default function SettingsPage() {
  const router = useRouter()
  const { data: account, error, isLoading } = useAccountSettings()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    const { error: logoutError } = await signOut()
    if (logoutError) {
      setIsLoggingOut(false)
      return
    }
    router.push('/login')
    router.refresh()
  }

  if (isLoading) {
    return (
      <DashboardPageShell title="Settings" showBack={false}>
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading settings…
        </div>
      </DashboardPageShell>
    )
  }

  if (error || !account) {
    return (
      <DashboardPageShell title="Settings" showBack={false}>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">
              {error?.message ?? 'Could not load your account.'}
            </p>
            <Button variant="link" className="mt-2 px-0" asChild>
              <Link href="/login">Sign in again</Link>
            </Button>
          </CardContent>
        </Card>
      </DashboardPageShell>
    )
  }

  return (
    <DashboardPageShell
      title="Settings"
      description="Manage your profile and preferences"
      showBack={false}
      className="space-y-6"
    >
      <StudentSettingsPanel account={account} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Account</CardTitle>
          <CardDescription>Sign out of PyLearn on this device</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={handleLogout} disabled={isLoggingOut}>
            {isLoggingOut ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing out…
              </>
            ) : (
              <>
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </DashboardPageShell>
  )
}
