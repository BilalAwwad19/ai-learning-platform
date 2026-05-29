"use client"

import { useCallback } from "react"
import { useRouter } from "next/navigation"

/**
 * Wraps App Router navigation so actions run only after client mount
 * (avoids "Router action dispatched before initialization" on Next.js 16).
 */
export function useSafeRouter() {
  const router = useRouter()

  const runWhenReady = useCallback(
    (action: () => void) => {
      if (!router) return

      const run = () => {
        try {
          action()
        } catch (error) {
          console.error("[safe-router] navigation failed:", error)
        }
      }

      if (typeof window === "undefined") {
        setTimeout(run, 0)
        return
      }

      run()
    },
    [router]
  )

  const safePush = useCallback(
    (url: string) => {
      runWhenReady(() => router.push(url))
    },
    [router, runWhenReady]
  )

  const safeReplace = useCallback(
    (url: string) => {
      runWhenReady(() => router.replace(url))
    },
    [router, runWhenReady]
  )

  const safeBack = useCallback(() => {
    runWhenReady(() => router.back())
  }, [router, runWhenReady])

  const safeRefresh = useCallback(() => {
    runWhenReady(() => router.refresh())
  }, [router, runWhenReady])

  return {
    router,
    safePush,
    safeReplace,
    safeBack,
    safeRefresh,
  }
}
