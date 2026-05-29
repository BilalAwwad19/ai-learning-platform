'use client'

import { useSyncExternalStore } from 'react'

const emptySubscribe = () => () => {}

/** True after client mount — avoids theme hydration mismatches. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}
