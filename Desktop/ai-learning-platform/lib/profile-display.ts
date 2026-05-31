/** First letter of display name, or email, for avatar fallbacks. */
export function profileInitial(
  name: string | null | undefined,
  email: string
): string {
  const trimmed = name?.trim()
  if (trimmed) return trimmed[0]!.toUpperCase()

  const fromEmail = email.trim()[0]
  return fromEmail ? fromEmail.toUpperCase() : '?'
}
