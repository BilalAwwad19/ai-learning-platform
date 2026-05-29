'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  DEFAULT_PLATFORM_SETTINGS,
  loadPlatformSettingsFromStorage,
  parsePlatformSettings,
  platformSettingsEqual,
  savePlatformSettingsToStorage,
  type PlatformSettings,
} from '@/lib/platform-settings'

export function usePlatformSettings() {
  const [settings, setSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS
  )
  const [savedSnapshot, setSavedSnapshot] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS
  )
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const loaded = loadPlatformSettingsFromStorage()
    setSettings(loaded)
    setSavedSnapshot(loaded)
    setHydrated(true)
  }, [])

  const isDirty = hydrated && !platformSettingsEqual(settings, savedSnapshot)

  const updateSettings = useCallback(
    (patch: Partial<PlatformSettings>) => {
      setSettings((prev) => parsePlatformSettings({ ...prev, ...patch }))
    },
    []
  )

  const saveSettings = useCallback(() => {
    const parsed = parsePlatformSettings(settings)
    savePlatformSettingsToStorage(parsed)
    setSettings(parsed)
    setSavedSnapshot(parsed)
    return parsed
  }, [settings])

  const resetToSaved = useCallback(() => {
    setSettings(savedSnapshot)
  }, [savedSnapshot])

  return {
    settings,
    savedSnapshot,
    hydrated,
    isDirty,
    updateSettings,
    saveSettings,
    resetToSaved,
    setSettings,
  }
}
