import { profileInitial } from '@/lib/profile-display'
import { cn } from '@/lib/utils'

const sizeStyles = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-16 text-lg',
} as const

type UserAvatarProps = {
  src?: string | null
  name?: string | null
  email?: string
  size?: keyof typeof sizeStyles
  className?: string
}

/**
 * Profile avatar with a persistent fallback circle.
 * The initial is always rendered; an image overlays it when `src` is set.
 */
export function UserAvatar({
  src,
  name,
  email = '',
  size = 'md',
  className,
}: UserAvatarProps) {
  const initial = profileInitial(name, email)
  const imageSrc = src?.trim() || null

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full',
        'bg-primary/10 font-semibold text-primary',
        sizeStyles[size],
        className
      )}
      role="img"
      aria-label={name?.trim() || email || 'User avatar'}
    >
      <span aria-hidden="true" className="leading-none select-none">
        {initial}
      </span>
      {imageSrc ? (
        <img
          src={imageSrc}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </div>
  )
}
