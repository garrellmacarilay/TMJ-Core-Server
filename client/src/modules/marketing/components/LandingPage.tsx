import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'

interface LandingPageProps {
  onNavigateToLogin: () => void
}

export default function LandingPage({ onNavigateToLogin }: LandingPageProps) {
  const { theme } = useTheme() // Required by rule 8 to import/use useTheme if colors are used

  return (
    <div className="min-h-screen w-screen bg-white dark:bg-zinc-950 font-sans text-zinc-900 dark:text-zinc-100 flex flex-col overflow-x-hidden transition-colors duration-200">
      {/* Navigation Header */}
      <header className="flex items-center justify-between px-[5%] py-6 bg-white dark:bg-zinc-950 border-b border-zinc-100 dark:border-zinc-900 sticky top-0 z-50">
        <div className="flex items-center gap-3 cursor-pointer">
          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-secondary-300 to-secondary-500 border-3 border-accent-500 flex items-center justify-center shadow-sm">
            <span className="font-sans font-extrabold text-[0.95rem] text-red-600">TMJ</span>
          </div>
          <span className="font-sans font-bold text-[1.15rem] text-zinc-900 dark:text-white tracking-tight">TMJ Manpower Services</span>
        </div>

        <nav className="hidden md:flex items-center gap-9">
          <a href="#about" className="text-zinc-600 dark:text-zinc-400 hover:text-primary transition-colors text-[0.95rem] font-medium no-underline">About Us</a>
          <a href="#services" className="text-zinc-600 dark:text-zinc-400 hover:text-primary transition-colors text-[0.95rem] font-medium no-underline">Services</a>
          <a href="#faqs" className="text-zinc-600 dark:text-zinc-400 hover:text-primary transition-colors text-[0.95rem] font-medium no-underline">FAQs</a>
          <a href="#contact" className="text-zinc-600 dark:text-zinc-400 hover:text-primary transition-colors text-[0.95rem] font-medium no-underline">Contact</a>
        </nav>

        <div className="flex items-center gap-4">
          <button onClick={onNavigateToLogin} className="bg-primary text-white border-none rounded-lg px-5 py-2.5 text-[0.95rem] font-semibold cursor-pointer hover:bg-primary-600 hover:-translate-y-[1px] hover:shadow-lg hover:shadow-primary/20 active:translate-y-0 transition-all font-sans">Sign Up</button>
          <button onClick={onNavigateToLogin} className="bg-white dark:bg-zinc-900 text-primary border-1.5 border-primary rounded-lg px-5 py-2.5 text-[0.95rem] font-semibold cursor-pointer hover:bg-primary/5 dark:hover:bg-primary/10 transition-all font-sans">Login</button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] items-center px-[5%] py-16 gap-12 max-w-[1400px] mx-auto w-full">
        <div className="flex flex-col items-start animate-slide-in">
          <h1 className="font-sans text-4xl sm:text-[3.8rem] font-extrabold leading-none text-zinc-900 dark:text-white mb-6 tracking-tight">
            Connecting Top<br />
            Talent with Leading<br />
            Industries
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed mb-9">
            Streamlined Recruitment. Compliance Deployment<br />
            Tracking. Reliable Manpower for Operational success.
          </p>
          <button onClick={onNavigateToLogin} className="bg-primary text-white border-none rounded-lg px-8 py-3.5 text-[1.05rem] font-semibold cursor-pointer hover:bg-primary-600 hover:-translate-y-[1px] hover:shadow-xl hover:shadow-primary/30 active:translate-y-0 transition-all font-sans">
            Join Our Network
          </button>
        </div>

        <div className="flex justify-center items-center animate-fade-in">
          <div className="bg-[url('/src/assets/landing_hero.png')] bg-cover bg-no-repeat rounded-2xl w-full h-[320px] sm:h-[440px] lg:h-[480px] shadow-lg shadow-black/5" />
        </div>
      </main>
    </div>
  )
}
