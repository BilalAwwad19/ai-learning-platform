'use client'

import { useEffect, useRef, useState } from 'react'
import { useTheme } from 'next-themes'
import { Loader2, Palette, User } from 'lucide-react'
import { mutate } from 'swr'
import { ProfileAvatarUpload } from '@/components/profile-avatar-upload'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { patchAccountAvatarCache } from '@/hooks/use-data'
import { notify } from '@/lib/notify'
import {
  removeStudentAvatarAction,
  updateStudentProfileAction,
  uploadStudentAvatarAction,
} from '@/lib/student-settings-actions'
import type { AccountSettings } from '@/lib/types'

export function StudentSettingsPanel({ account }: { account: AccountSettings }) {
  const { theme, setTheme } = useTheme()
  const isMountedRef = useRef(false)

  const [fullName, setFullName] = useState(account.full_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(account.avatar_url)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  const profileDirty = fullName.trim() !== (account.full_name ?? '').trim()

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (isMountedRef.current) setFullName(account.full_name ?? '')
  }, [account.full_name])

  useEffect(() => {
    if (isMountedRef.current) setAvatarUrl(account.avatar_url)
  }, [account.avatar_url])

  const handleAvatarChange = (url: string | null) => {
    setAvatarUrl(url)
    patchAccountAvatarCache(url)
  }

  const handleSaveProfile = async () => {
    setIsSavingProfile(true)
    const result = await updateStudentProfileAction(fullName)
    if (!isMountedRef.current) return
    setIsSavingProfile(false)

    if (!result.success) {
      notify.error('Could not save profile', result.error)
      return
    }

    const trimmed = fullName.trim() || null
    mutate(
      'account-settings',
      (current: AccountSettings | null | undefined) =>
        current ? { ...current, full_name: trimmed } : current,
      { revalidate: false }
    )
    mutate(
      'user',
      (current) => (current ? { ...current, full_name: trimmed } : current),
      { revalidate: false }
    )
    notify.success('Profile updated')
  }

  const handleAvatarUpload = async (formData: FormData) => {
    const result = await uploadStudentAvatarAction(formData)
    if (result.success) notify.success('Avatar updated')
    return result
  }

  const handleAvatarRemove = async () => {
    const result = await removeStudentAvatarAction()
    if (result.success) notify.success('Avatar removed')
    return result
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <User className="h-5 w-5" />
            Profile
          </CardTitle>
          <CardDescription>Your name and profile photo</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ProfileAvatarUpload
            avatarUrl={avatarUrl}
            displayName={fullName || account.full_name}
            email={account.email}
            onUpload={handleAvatarUpload}
            onRemove={handleAvatarRemove}
            onAvatarChange={handleAvatarChange}
            disabled={isSavingProfile}
          />

          <div className="grid gap-4 sm:max-w-md">
            <div className="space-y-2">
              <Label htmlFor="student-full-name">Full name</Label>
              <Input
                id="student-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                disabled={isSavingProfile}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="student-email">Email</Label>
              <Input
                id="student-email"
                type="email"
                value={account.email}
                disabled
                className="bg-muted"
              />
            </div>
          </div>

          <Button
            onClick={handleSaveProfile}
            disabled={isSavingProfile || !profileDirty}
          >
            {isSavingProfile ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Save profile'
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Palette className="h-5 w-5" />
            Appearance
          </CardTitle>
          <CardDescription>Choose how PyLearn looks on your device</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {(['light', 'dark', 'system'] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={theme === value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTheme(value)}
            >
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
