"use client"

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { usePathname } from "next/navigation"

import {
  appendFocusQueryToHref,
  resolveLessonFocusMode,
  writeLessonFocusModeToStorage,
} from "@/lib/lesson-focus-mode-client"
import { syncLessonViewToBrowserHistory } from "@/lib/lesson-view-params"

type LessonFocusModeContextValue = {
  isFocusMode: boolean
  isFocusModeHydrated: boolean
  setFocusMode: (enabled: boolean) => void
  toggleFocusMode: () => void
  appendFocusToLessonHref: (href: string) => string
}

const LessonFocusModeContext = createContext<LessonFocusModeContextValue | null>(
  null
)

export function LessonFocusModeProvider({
  children,
  initialFocusMode = false,
}: {
  children: ReactNode
  initialFocusMode?: boolean
}) {
  const pathname = usePathname() ?? ""
  const [isFocusMode, setIsFocusModeState] = useState(initialFocusMode)
  const [isFocusModeHydrated, setIsFocusModeHydrated] = useState(false)

  useLayoutEffect(() => {
    setIsFocusModeState(resolveLessonFocusMode(initialFocusMode))
    setIsFocusModeHydrated(true)
  }, [initialFocusMode])

  useLayoutEffect(() => {
    if (!isFocusModeHydrated) return
    writeLessonFocusModeToStorage(isFocusMode)
    syncLessonViewToBrowserHistory(pathname, { tab: "lesson", focus: isFocusMode })
  }, [isFocusMode, isFocusModeHydrated, pathname])

  useLayoutEffect(() => {
    const root = document.documentElement
    if (isFocusMode && isFocusModeHydrated) {
      root.dataset.lessonFocus = "true"
      root.classList.add("lesson-focus-mode")
    } else {
      delete root.dataset.lessonFocus
      root.classList.remove("lesson-focus-mode")
    }
    return () => {
      delete root.dataset.lessonFocus
      root.classList.remove("lesson-focus-mode")
    }
  }, [isFocusMode, isFocusModeHydrated])

  useLayoutEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      setIsFocusModeState(resolveLessonFocusMode(initialFocusMode))
    }
    window.addEventListener("pageshow", onPageShow)
    return () => window.removeEventListener("pageshow", onPageShow)
  }, [initialFocusMode])

  const setFocusMode = useCallback((enabled: boolean) => {
    setIsFocusModeState(enabled)
    writeLessonFocusModeToStorage(enabled)
  }, [])

  const toggleFocusMode = useCallback(() => {
    setIsFocusModeState((prev) => {
      const next = !prev
      writeLessonFocusModeToStorage(next)
      return next
    })
  }, [])

  const appendFocusToLessonHref = useCallback(
    (href: string) => appendFocusQueryToHref(href, isFocusMode),
    [isFocusMode]
  )

  const value = useMemo(
    () => ({
      isFocusMode,
      isFocusModeHydrated,
      setFocusMode,
      toggleFocusMode,
      appendFocusToLessonHref,
    }),
    [
      isFocusMode,
      isFocusModeHydrated,
      setFocusMode,
      toggleFocusMode,
      appendFocusToLessonHref,
    ]
  )

  return (
    <LessonFocusModeContext.Provider value={value}>
      {children}
    </LessonFocusModeContext.Provider>
  )
}

export function useLessonFocusMode(): LessonFocusModeContextValue {
  const ctx = useContext(LessonFocusModeContext)
  if (!ctx) {
    throw new Error("useLessonFocusMode must be used within LessonFocusModeProvider")
  }
  return ctx
}

export function useLessonFocusModeOptional(): LessonFocusModeContextValue | null {
  return useContext(LessonFocusModeContext)
}
