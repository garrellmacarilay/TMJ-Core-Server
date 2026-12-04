import { useOnlineStatus } from './useOnlineStatus'

interface OfflineBannerProps {
  /** Overrides the browser's connection state (used by tests). */
  online?: boolean
}

/**
 * Tells the user when the connection drops. It floats at the bottom centre, does not block clicks and takes
 * no layout space, so it never shifts the page or covers the pinned sidebar profile menu.
 */
export default function OfflineBanner({ online }: OfflineBannerProps) {
  const browserOnline = useOnlineStatus()
  if (online ?? browserOnline) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4 print:hidden"
    >
      <p className="rounded-full bg-[#0d0d0d] px-4 py-2 text-center text-[13px] font-medium text-white shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
        You&apos;re offline. Changes can&apos;t be saved until you reconnect.
      </p>
    </div>
  )
}
