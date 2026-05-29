'use client'

import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SettingsSaveFooter({
  onSave,
  onReset,
  isSaving,
  saveDisabled,
  saveLabel = 'Save changes',
}: {
  onSave: () => void
  onReset?: () => void
  isSaving: boolean
  saveDisabled?: boolean
  saveLabel?: string
}) {
  return (
    <>
      <Button onClick={onSave} disabled={isSaving || saveDisabled}>
        {isSaving ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Saving…
          </>
        ) : (
          saveLabel
        )}
      </Button>
      {onReset && (
        <Button
          type="button"
          variant="outline"
          onClick={onReset}
          disabled={isSaving || saveDisabled}
        >
          Reset
        </Button>
      )}
    </>
  )
}
