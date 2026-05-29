"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { User, Palette, Loader2, LogOut } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { signOut } from "@/lib/auth"
import { updateProfileFullName } from "@/lib/profiles"
import { createClient } from "@/lib/supabase/client"
import { useAccountSettings } from "@/hooks/use-data"
import { cn } from "@/lib/utils"
import type { AccountSettings, UserRole } from "@/lib/types"
import { mutate } from "swr"
import { DashboardPageShell } from "@/components/dashboard-page-shell"

function roleLabel(role: UserRole): string {
  return role === "admin" ? "Admin" : "Student"
}

function ProfileCard({
  account,
  saveError,
  setSaveError,
  onLogout,
  isLoggingOut,
}: {
  account: AccountSettings
  saveError: string | null
  setSaveError: (value: string | null) => void
  onLogout: () => void
  isLoggingOut: boolean
}) {
  const [fullName, setFullName] = useState(account.full_name ?? "")
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const profileDirty =
    fullName.trim() !== (account.full_name ?? "").trim()

  const handleSaveProfile = async () => {
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(false)

    const supabase = createClient()
    const result = await updateProfileFullName(supabase, account.id, fullName)

    if (!result.success) {
      setSaveError(result.error ?? "Failed to update profile.")
      setIsSaving(false)
      return
    }

    await mutate("account-settings")
    await mutate("user")
    setSaveSuccess(true)
    setIsSaving(false)
    setTimeout(() => setSaveSuccess(false), 3000)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="w-5 h-5" />
          Profile
        </CardTitle>
        <CardDescription>Update your personal information</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="w-8 h-8 text-primary" />
          </div>
          <div>
            <p className="font-medium text-sm">
              {account.full_name || "No name set"}
            </p>
            <p className="text-xs text-muted-foreground">{account.email}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                setSaveSuccess(false)
              }}
              placeholder="Your full name"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={account.email}
              readOnly
              disabled
              className="bg-muted/50 cursor-not-allowed"
            />
            <p className="text-xs text-muted-foreground">
              Email is managed by your sign-in provider and cannot be changed here.
            </p>
          </div>
        </div>

        <div className="space-y-2 max-w-xs">
          <Label htmlFor="role">Role</Label>
          <Input
            id="role"
            value={roleLabel(account.role)}
            readOnly
            disabled
            className="bg-muted/50 cursor-not-allowed capitalize"
          />
        </div>

        {saveError && (
          <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
            {saveError}
          </p>
        )}
        {saveSuccess && (
          <p className="text-sm text-green-700 bg-green-50 dark:bg-green-950/30 dark:text-green-400 rounded-md px-3 py-2">
            Profile updated successfully.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <Button
            onClick={handleSaveProfile}
            disabled={isSaving || !profileDirty}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving…
              </>
            ) : (
              "Update Profile"
            )}
          </Button>
          <Button variant="outline" onClick={onLogout} disabled={isLoggingOut}>
            {isLoggingOut ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <LogOut className="w-4 h-4 mr-2" />
                Log out
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const { data: account, error, isLoading } = useAccountSettings()

  const [saveError, setSaveError] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    setSaveError(null)
    const { error: logoutError } = await signOut()
    if (logoutError) {
      setSaveError(logoutError)
      setIsLoggingOut(false)
      return
    }
    router.push("/login")
    router.refresh()
  }

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading account settings…</p>
      </div>
    )
  }

  if (error || !account) {
    return (
      <DashboardPageShell
        title="Settings"
        showBack={false}
        maxWidth="4xl"
        className="space-y-4"
      >
        <Card className="border-destructive/50">
          <CardContent className="p-6 space-y-4">
            <p className="text-sm text-destructive">
              {error?.message ?? "Could not load your account. Please sign in again."}
            </p>
            <Button asChild variant="outline">
              <Link href="/login">Go to login</Link>
            </Button>
          </CardContent>
        </Card>
      </DashboardPageShell>
    )
  }

  return (
    <DashboardPageShell
      title="Settings"
      description="Manage your account and preferences"
      showBack={false}
      maxWidth="4xl"
      className="space-y-8"
    >
      <ProfileCard
        key={account.id}
        account={account}
        saveError={saveError}
        setSaveError={setSaveError}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Appearance
          </CardTitle>
          <CardDescription>Customize the look and feel</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="font-medium text-sm">Theme</p>
              <p className="text-xs text-muted-foreground">
                Choose your preferred theme
              </p>
            </div>
            <div className="flex gap-2">
              {(["light", "dark", "system"] as const).map((value) => (
                <Button
                  key={value}
                  variant={theme === value ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setTheme(value)}
                  className={cn("capitalize")}
                >
                  {value}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </DashboardPageShell>
  )
}
