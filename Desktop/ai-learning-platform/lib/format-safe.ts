import { format } from 'date-fns'

/** UI-only date formatting — avoids "Invalid Date" on bad/missing ISO strings. */
export function formatIsoDateSafe(
  iso: string | null | undefined,
  pattern = 'MMMM d, yyyy'
): string {
  if (!iso?.trim()) return 'Date unavailable'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return format(date, pattern)
}
