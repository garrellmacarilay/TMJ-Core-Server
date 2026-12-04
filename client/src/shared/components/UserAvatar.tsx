import { useState } from 'react'

interface UserAvatarProps {
  /** The user's photo URL; empty means "no photo", so the default avatar is shown. */
  src?: string | null
  /** Default avatar image shown when there is no photo or the photo fails to load. */
  fallback: string
  className?: string
  size?: number
}

/**
 * A profile photo with a built-in safety net: when there is no photo, or its (short-lived) link has expired
 * and the image fails to load, the default avatar is shown instead of a broken image.
 */
export default function UserAvatar({ src, fallback, className, size = 32 }: UserAvatarProps) {
  const [failed, setFailed] = useState<string | null>(null)
  const shown = src && src !== failed ? src : fallback
  return (
    <img
      src={shown}
      alt=""
      width={size}
      height={size}
      className={className}
      onError={() => { if (src) setFailed(src) }}
    />
  )
}
