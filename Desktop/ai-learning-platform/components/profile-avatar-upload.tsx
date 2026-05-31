'use client'

import { useEffect, useRef, useState } from 'react'
import { ImageIcon, Loader2, Trash2 } from 'lucide-react'

import { UserAvatar } from '@/components/user-avatar'
import { Button } from '@/components/ui/button'
import { validateAvatarFile, formatAvatarMaxSizeLabel } from '@/lib/profile-avatar'
import { cn } from '@/lib/utils'

type ProfileAvatarUploadProps = {
  avatarUrl: string | null
  displayName: string | null
  email: string
  onUpload: (formData: FormData) => Promise<{ success: boolean; error?: string; avatarUrl?: string }>
  onRemove: () => Promise<{ success: boolean; error?: string }>
  onAvatarChange?: (url: string | null) => void
  disabled?: boolean
}

export function ProfileAvatarUpload({
  avatarUrl,
  displayName,
  email,
  onUpload,
  onRemove,
  onAvatarChange,
  disabled = false,
}: ProfileAvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const isMountedRef = useRef(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(avatarUrl)
  const [isUploading, setIsUploading] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isBusy = isUploading || isRemoving
  const hasAvatar = Boolean(previewUrl)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!isBusy && isMountedRef.current) {
      setPreviewUrl(avatarUrl)
    }
  }, [avatarUrl, isBusy])

  const handleSelectFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    const validationError = validateAvatarFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    setError(null)
    const localPreview = URL.createObjectURL(file)
    setPreviewUrl(localPreview)
    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('avatar', file)
      const result = await onUpload(formData)

      if (!isMountedRef.current) return

      if (!result.success) {
        setPreviewUrl(avatarUrl)
        setError(result.error ?? 'Could not upload avatar.')
        return
      }

      if (result.avatarUrl) {
        URL.revokeObjectURL(localPreview)
        setPreviewUrl(result.avatarUrl)
        onAvatarChange?.(result.avatarUrl)
      }
    } catch {
      if (!isMountedRef.current) return
      setPreviewUrl(avatarUrl)
      setError('Could not upload avatar.')
    } finally {
      if (isMountedRef.current) {
        setIsUploading(false)
      }
    }
  }

  const handleRemoveAvatar = async () => {
    if (!hasAvatar) return

    const previousUrl = previewUrl
    setError(null)
    setPreviewUrl(null)
    setIsRemoving(true)

    try {
      const result = await onRemove()

      if (!isMountedRef.current) return

      if (!result.success) {
        setPreviewUrl(previousUrl)
        setError(result.error ?? 'Could not remove avatar.')
        return
      }

      onAvatarChange?.(null)
    } catch {
      if (!isMountedRef.current) return
      setPreviewUrl(previousUrl)
      setError('Could not remove avatar.')
    } finally {
      if (isMountedRef.current) {
        setIsRemoving(false)
      }
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <UserAvatar
          src={previewUrl}
          name={displayName}
          email={email}
          size="lg"
        />

        <div className="flex flex-1 flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={disabled || isBusy}
            onChange={handleSelectFile}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || isBusy}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ImageIcon className="mr-2 h-4 w-4" />
            )}
            {isUploading ? 'Uploading…' : 'Upload avatar'}
          </Button>
          {hasAvatar ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || isBusy}
              onClick={handleRemoveAvatar}
            >
              {isRemoving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              {isRemoving ? 'Removing…' : 'Remove avatar'}
            </Button>
          ) : null}
          <p className="w-full text-xs text-muted-foreground sm:w-auto">
            JPG, PNG, or WebP · max {formatAvatarMaxSizeLabel()}
          </p>
        </div>
      </div>

      {error ? (
        <p className={cn('text-sm text-destructive')}>{error}</p>
      ) : null}
    </div>
  )
}
