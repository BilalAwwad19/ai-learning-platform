'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSafeRouter } from '@/hooks/use-safe-router'
import {
  Bell,
  BookOpen,
  Bot,
  Loader2,
  Lock,
  LogOut,
  Shield,
  User,
  Users,
  Building2,
} from 'lucide-react'
import { PasswordInput } from '@/components/password-input'
import { ProfileAvatarUpload } from '@/components/profile-avatar-upload'
import { SettingsSaveFooter } from '@/components/admin/settings/settings-save-footer'
import { SettingsSectionCard } from '@/components/admin/settings/settings-section-card'
import { SettingsToggleRow } from '@/components/admin/settings/settings-toggle-row'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { usePlatformSettings } from '@/hooks/use-platform-settings'
import {
  signOutAllSessionsAction,
  updateAdminPasswordAction,
  updateAdminProfileAction,
  uploadAdminAvatarAction,
  removeAdminAvatarAction,
} from '@/lib/admin-settings-actions'
import { notify } from '@/lib/notify'
import type { AccountSettings } from '@/lib/types'
import { cn } from '@/lib/utils'

function roleLabel(role: AccountSettings['role']) {
  return role === 'admin' ? 'Administrator' : 'Student'
}

export function AdminSettingsPanel({
  account,
}: {
  account: AccountSettings
}) {
  const { safeRefresh } = useSafeRouter()
  const platform = usePlatformSettings()
  const isMountedRef = useRef(false)

  const [fullName, setFullName] = useState(account.full_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(account.avatar_url)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (isMountedRef.current) {
      setFullName(account.full_name ?? '')
    }
  }, [account.full_name])

  useEffect(() => {
    if (isMountedRef.current) {
      setAvatarUrl(account.avatar_url)
    }
  }, [account.avatar_url])

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  const [isSavingPlatform, setIsSavingPlatform] = useState(false)
  const [isSigningOutAll, setIsSigningOutAll] = useState(false)

  const profileDirty =
    fullName.trim() !== (account.full_name ?? '').trim()

  const { settings, updateSettings, saveSettings, resetToSaved, isDirty, hydrated } =
    platform

  const handleSaveProfile = async () => {
    setIsSavingProfile(true)
    const result = await updateAdminProfileAction(fullName)
    if (!isMountedRef.current) return
    setIsSavingProfile(false)
    if (!result.success) {
      notify.error('Could not save profile', result.error)
      return
    }
    notify.success('Profile updated')
    safeRefresh()
  }

  const handleAvatarUpload = async (formData: FormData) => {
    const result = await uploadAdminAvatarAction(formData)
    if (result.success) {
      notify.success('Avatar updated')
    }
    return result
  }

  const handleAvatarRemove = async () => {
    const result = await removeAdminAvatarAction()
    if (result.success) {
      notify.success('Avatar removed')
    }
    return result
  }

  const handleSavePassword = async () => {
    if (newPassword.length < 8) {
      notify.error('Password too short', 'Use at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      notify.error('Passwords do not match')
      return
    }

    setIsSavingPassword(true)
    const result = await updateAdminPasswordAction(newPassword)
    if (!isMountedRef.current) return
    setIsSavingPassword(false)

    if (!result.success) {
      notify.error('Could not update password', result.error)
      return
    }

    setNewPassword('')
    setConfirmPassword('')
    notify.success('Password updated')
  }

  const handleSavePlatformSettings = async () => {
    setIsSavingPlatform(true)
    try {
      saveSettings()
      notify.success('Platform settings saved', 'Stored locally in this browser until server persistence is added.')
    } catch {
      notify.error('Could not save settings')
    } finally {
      setIsSavingPlatform(false)
    }
  }

  const handleSignOutAllSessions = () => {
    setIsSigningOutAll(true)
    signOutAllSessionsAction().catch((err: unknown) => {
      if (!isMountedRef.current) return
      const message =
        err instanceof Error ? err.message : 'Could not sign out all sessions'
      notify.error('Sign out failed', message)
      setIsSigningOutAll(false)
    })
  }

  const maxUsersInput =
    settings.maxUsers === null ? '' : String(settings.maxUsers)
  const sessionTimeoutInput =
    settings.sessionTimeoutMinutes === null
      ? ''
      : String(settings.sessionTimeoutMinutes)

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* A) Profile */}
      <SettingsSectionCard
        icon={User}
        title="Profile settings"
        description="Your administrator account details"
        footer={
          <SettingsSaveFooter
            onSave={handleSaveProfile}
            isSaving={isSavingProfile}
            saveDisabled={!profileDirty}
            saveLabel="Save profile"
          />
        }
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <ProfileAvatarUpload
            avatarUrl={avatarUrl}
            displayName={fullName || account.full_name}
            email={account.email}
            onUpload={handleAvatarUpload}
            onRemove={handleAvatarRemove}
            onAvatarChange={setAvatarUrl}
            disabled={isSavingProfile}
          />
          <Badge variant="secondary" className="self-start">
            {roleLabel(account.role)}
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="admin-full-name">Full name</Label>
            <Input
              id="admin-full-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              disabled={isSavingProfile}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-email">Email</Label>
            <Input
              id="admin-email"
              type="email"
              value={account.email}
              readOnly
              disabled
              className="cursor-not-allowed bg-muted/50"
            />
            <p className="text-xs text-muted-foreground">
              Managed by your sign-in provider.
            </p>
          </div>
        </div>

        <Separator />

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium">Change password</p>
            <p className="text-xs text-muted-foreground">
              Update your password or use email reset if you signed in with OAuth.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                disabled={isSavingPassword}
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm password</Label>
              <PasswordInput
                id="confirm-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                disabled={isSavingPassword}
                autoComplete="new-password"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleSavePassword}
              disabled={
                isSavingPassword || !newPassword || newPassword !== confirmPassword
              }
            >
              {isSavingPassword ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Update password
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href="/forgot-password">Send reset email</Link>
            </Button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* B) Platform */}
      <SettingsSectionCard
        icon={Building2}
        title="Platform settings"
        description="Global platform behavior (saved locally for now)"
        footer={
          <SettingsSaveFooter
            onSave={handleSavePlatformSettings}
            onReset={resetToSaved}
            isSaving={isSavingPlatform}
            saveDisabled={!hydrated || !isDirty}
          />
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="platform-name">Platform name</Label>
            <Input
              id="platform-name"
              value={settings.platformName}
              onChange={(e) =>
                updateSettings({ platformName: e.target.value })
              }
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="platform-description">Platform description</Label>
            <Textarea
              id="platform-description"
              value={settings.platformDescription}
              onChange={(e) =>
                updateSettings({ platformDescription: e.target.value })
              }
              rows={3}
            />
          </div>
        </div>

        <SettingsToggleRow
          id="maintenance-mode"
          label="Maintenance mode"
          description="UI preference only — does not block student routes yet."
          checked={settings.maintenanceMode}
          onCheckedChange={(checked) =>
            updateSettings({ maintenanceMode: checked })
          }
        />

        <div className="space-y-2 max-w-md">
          <Label htmlFor="default-landing">Default landing page</Label>
          <Select
            value={settings.defaultLandingPage}
            onValueChange={(value) =>
              updateSettings({
                defaultLandingPage: value as typeof settings.defaultLandingPage,
              })
            }
          >
            <SelectTrigger id="default-landing">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dashboard">Student dashboard</SelectItem>
              <SelectItem value="courses">Course catalog</SelectItem>
              <SelectItem value="home">Marketing home</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </SettingsSectionCard>

      {/* C) User management */}
      <SettingsSectionCard
        icon={Users}
        title="User management"
        description="Registration defaults and admin access"
        footer={
          <SettingsSaveFooter
            onSave={handleSavePlatformSettings}
            onReset={resetToSaved}
            isSaving={isSavingPlatform}
            saveDisabled={!hydrated || !isDirty}
          />
        }
      >
        <SettingsToggleRow
          id="allow-registrations"
          label="Allow new registrations"
          description="When disabled, signup should be restricted (enforcement coming with server settings)."
          checked={settings.allowRegistrations}
          onCheckedChange={(checked) =>
            updateSettings({ allowRegistrations: checked })
          }
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="default-role">Default role for new users</Label>
            <Select
              value={settings.defaultUserRole}
              onValueChange={(value) =>
                updateSettings({
                  defaultUserRole: value as typeof settings.defaultUserRole,
                })
              }
            >
              <SelectTrigger id="default-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="max-users">User limit (placeholder)</Label>
            <Input
              id="max-users"
              type="number"
              min={1}
              placeholder="Unlimited"
              value={maxUsersInput}
              onChange={(e) => {
                const v = e.target.value.trim()
                updateSettings({
                  maxUsers: v === '' ? null : Number(v),
                })
              }}
            />
            <p className="text-xs text-muted-foreground">
              Leave empty for unlimited. Not enforced until server persistence.
            </p>
          </div>
        </div>

        <div className="rounded-lg border bg-muted/20 p-4">
          <p className="text-sm font-medium">Admin role management</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Promote or demote users from the users directory.
          </p>
          <Button type="button" variant="outline" size="sm" className="mt-3" asChild>
            <Link href="/admin/users">Manage users</Link>
          </Button>
        </div>
      </SettingsSectionCard>

      {/* D) Course */}
      <SettingsSectionCard
        icon={BookOpen}
        title="Course settings"
        description="Publishing, visibility, and enrollment behavior"
        footer={
          <SettingsSaveFooter
            onSave={handleSavePlatformSettings}
            onReset={resetToSaved}
            isSaving={isSavingPlatform}
            saveDisabled={!hydrated || !isDirty}
          />
        }
      >
        <SettingsToggleRow
          id="allow-publishing"
          label="Allow course publishing"
          description="Admins can mark courses as available to learners."
          checked={settings.allowCoursePublishing}
          onCheckedChange={(checked) =>
            updateSettings({ allowCoursePublishing: checked })
          }
        />

        <div className="space-y-2 max-w-md">
          <Label htmlFor="course-visibility">Default course visibility</Label>
          <Select
            value={settings.defaultCourseVisibility}
            onValueChange={(value) =>
              updateSettings({
                defaultCourseVisibility:
                  value as typeof settings.defaultCourseVisibility,
              })
            }
          >
            <SelectTrigger id="course-visibility">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="public">Public catalog</SelectItem>
              <SelectItem value="enrolled_only">Enrolled students only</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <SettingsToggleRow
          id="lesson-order"
          label="Order lessons by index"
          description="Use order_index when displaying curriculum (recommended)."
          checked={settings.lessonOrderByIndex}
          onCheckedChange={(checked) =>
            updateSettings({ lessonOrderByIndex: checked })
          }
        />

        <SettingsToggleRow
          id="auto-enroll"
          label="Auto-enroll on first visit"
          description="Automatically enroll new students in a default course when enabled."
          checked={settings.autoEnrollOnFirstVisit}
          onCheckedChange={(checked) =>
            updateSettings({ autoEnrollOnFirstVisit: checked })
          }
        />
      </SettingsSectionCard>

      {/* E) AI Tutor */}
      <SettingsSectionCard
        icon={Bot}
        title="AI tutor settings"
        description="Configure the in-lesson AI assistant"
        footer={
          <SettingsSaveFooter
            onSave={handleSavePlatformSettings}
            onReset={resetToSaved}
            isSaving={isSavingPlatform}
            saveDisabled={!hydrated || !isDirty}
          />
        }
      >
        <SettingsToggleRow
          id="ai-enabled"
          label="AI tutor enabled"
          description="Disable to hide tutor UI for students (enforcement in API coming)."
          checked={settings.aiTutorEnabled}
          onCheckedChange={(checked) =>
            updateSettings({ aiTutorEnabled: checked })
          }
        />

        <div className="space-y-2 max-w-md">
          <Label htmlFor="ai-length">Response length preference</Label>
          <Select
            value={settings.aiResponseLength}
            onValueChange={(value) =>
              updateSettings({
                aiResponseLength: value as typeof settings.aiResponseLength,
              })
            }
          >
            <SelectTrigger id="ai-length">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="concise">Concise</SelectItem>
              <SelectItem value="balanced">Balanced</SelectItem>
              <SelectItem value="detailed">Detailed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <SettingsToggleRow
          id="ai-memory"
          label="Context memory"
          description="Retain lesson context within a session for follow-up questions."
          checked={settings.aiContextMemory}
          onCheckedChange={(checked) =>
            updateSettings({ aiContextMemory: checked })
          }
        />

        <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          AI provider API keys and model selection will be configured here in a
          future release.
        </div>
      </SettingsSectionCard>

      {/* F) Notifications */}
      <SettingsSectionCard
        icon={Bell}
        title="Notifications"
        description="Platform and admin alert preferences"
        footer={
          <SettingsSaveFooter
            onSave={handleSavePlatformSettings}
            onReset={resetToSaved}
            isSaving={isSavingPlatform}
            saveDisabled={!hydrated || !isDirty}
          />
        }
      >
        <SettingsToggleRow
          id="platform-notifications"
          label="Platform notifications"
          description="In-app notifications for course and progress events."
          checked={settings.platformNotificationsEnabled}
          onCheckedChange={(checked) =>
            updateSettings({ platformNotificationsEnabled: checked })
          }
        />
        <SettingsToggleRow
          id="email-notifications"
          label="Email notifications"
          description="Send transactional emails for enrollments and milestones."
          checked={settings.emailNotificationsEnabled}
          onCheckedChange={(checked) =>
            updateSettings({ emailNotificationsEnabled: checked })
          }
        />
        <SettingsToggleRow
          id="admin-alerts"
          label="Admin alerts"
          description="Notify administrators of signups and enrollment spikes."
          checked={settings.adminAlertsEnabled}
          onCheckedChange={(checked) =>
            updateSettings({ adminAlertsEnabled: checked })
          }
        />
      </SettingsSectionCard>

      {/* G) Security */}
      <SettingsSectionCard
        icon={Shield}
        title="Security"
        description="Session and account protection"
      >
        <div className="space-y-2 max-w-md">
          <Label htmlFor="session-timeout">Session timeout (minutes)</Label>
          <Input
            id="session-timeout"
            type="number"
            min={5}
            placeholder="Use platform default"
            value={sessionTimeoutInput}
            onChange={(e) => {
              const v = e.target.value.trim()
              updateSettings({
                sessionTimeoutMinutes: v === '' ? null : Number(v),
              })
            }}
          />
          <p className="text-xs text-muted-foreground">
            Placeholder — not enforced until server-side session policy exists.
          </p>
        </div>

        <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Account protection</p>
              <p className="text-sm text-muted-foreground">
                Use a strong unique password. Two-factor authentication will be
                available in a future update.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border px-4 py-3">
          <div>
            <p className="text-sm font-medium">Sign out everywhere</p>
            <p className="text-sm text-muted-foreground">
              Ends all active sessions on every device.
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isSigningOutAll}
              >
                {isSigningOutAll ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="mr-2 h-4 w-4" />
                )}
                Log out all sessions
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Log out all sessions?</AlertDialogTitle>
                <AlertDialogDescription>
                  You will be signed out on this device and all other devices.
                  You must sign in again to continue.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className={cn('bg-destructive text-destructive-foreground hover:bg-destructive/90')}
                  onClick={handleSignOutAllSessions}
                >
                  Log out everywhere
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <div className="flex justify-end">
          <SettingsSaveFooter
            onSave={handleSavePlatformSettings}
            onReset={resetToSaved}
            isSaving={isSavingPlatform}
            saveDisabled={!hydrated || !isDirty}
            saveLabel="Save security preferences"
          />
        </div>
      </SettingsSectionCard>
    </div>
  )
}
