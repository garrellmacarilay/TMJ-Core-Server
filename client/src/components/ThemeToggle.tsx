import { useTheme, Theme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  const themes: { id: Theme; label: string; icon: string }[] = [
    { id: 'light', label: 'Light', icon: '☀️' },
    { id: 'dark', label: 'Dark', icon: '🌙' },
    { id: 'corporate', label: 'Corporate', icon: '🏢' },
  ]

  return (
    <div className="inline-flex p-1 bg-secondary-100 dark:bg-zinc-800 rounded-lg gap-1 border border-secondary-200 dark:border-zinc-700 font-sans">
      {themes.map((t) => (
        <button
          key={t.id}
          onClick={() => setTheme(t.id)}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer",
            theme === t.id
              ? "bg-primary text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-secondary-200/50 dark:hover:bg-zinc-700/50"
          )}
        >
          <span>{t.icon}</span>
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  )
}
