import { useCallback, useState } from 'react'

const STORAGE_KEY = 'tmj-sidebar-collapsed'

/**
 * Whether the desktop sidebar is collapsed to its icon rail. Remembered in this browser so the sidebar
 * keeps the same width when the user moves between pages (each page used to reset it). It is a layout
 * preference only; nothing about the user or their data is stored.
 */
export function useSidebarCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Storage can be blocked (private mode); the toggle still works for this page view.
      }
      return next
    })
  }, [])

  return [collapsed, toggle]
}
