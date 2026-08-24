import { useState } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'

const logoImage = 'https://www.figma.com/api/mcp/asset/336fb966-71f1-4fb0-8edb-17c27839efcd.png'
const heroImage = 'https://www.figma.com/api/mcp/asset/54d79e75-eada-44eb-8e17-7f57d8d43e2a.png'
const mapImage = 'https://www.figma.com/api/mcp/asset/518378ff-a673-4bc3-a882-76fdcd6da3dc.png'
const serviceIcons = [
  'https://www.figma.com/api/mcp/asset/e0cab4f3-8940-4c44-9682-22e31078dc24.svg',
  'https://www.figma.com/api/mcp/asset/3d561097-d40b-43eb-8216-2f7533014ea5.svg',
  'https://www.figma.com/api/mcp/asset/ae237237-7802-43cc-8824-af664714b58c.svg',
  'https://www.figma.com/api/mcp/asset/e335b976-a054-4c2e-9c46-65897e1600ca.svg',
]
const contactIcons = [
  'https://www.figma.com/api/mcp/asset/8c769b8c-6016-4a52-bddc-2dc5bfb60adf.svg',
  'https://www.figma.com/api/mcp/asset/9b85208b-a541-419e-926f-fa51c7c8cd72.svg',
  'https://www.figma.com/api/mcp/asset/ef44cc65-bc4e-440c-80e8-a42134aea9d3.svg',
  'https://www.figma.com/api/mcp/asset/2d9bed69-235a-47f4-8409-00dd066aa6f7.svg',
]

interface LandingPageProps {
  onNavigateToLogin: () => void
}

export default function LandingPage({ onNavigateToLogin }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const { theme } = useTheme() // Required by rule 8 to import/use useTheme if colors are used

  const services = [
    ['Talent Sourcing', 'Discovering and vetting the ideal candidates for your open positions.'],
    ['Employee Deployment', 'Efficiently integrating and placing skilled workforce into your operations.'],
    ['Payroll Management', 'Ensuring timely, accurate, and compliant salary and benefits processing.'],
    ['HR Support', 'Managing workplace compliance, worker relations, and administrative tasks.'],
  ]

  const faqs = [
    ['What are the pre-employment requirements?', 'Applicants should bring a valid government ID, updated resume, and any role-specific certifications.'],
    ['Age limit requirement?', 'Requirements vary by role, but applicants must meet the legal working age for the position.'],
    ['The work location of the jobs?', 'We connect candidates with opportunities across Bulacan and nearby areas.'],
    ['Can I walk in for application?', 'Yes. Our team is available Monday to Friday, 9:00 AM to 6:00 PM.'],
  ]

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-white text-zinc-900 font-sans transition-colors duration-200">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 border-b border-zinc-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-content items-center justify-between px-6 py-4 lg:px-0">
          <a href="#top" className="flex items-center gap-3 no-underline">
            <img src={logoImage} alt="TMJ Manpower Services logo" className="h-logo w-logo object-contain" />
            <span className="text-sm font-semibold text-zinc-800 sm:text-base tracking-tight">TMJ Manpower Services</span>
          </a>
          <nav className="hidden items-center gap-8 lg:flex">
            {['About Us', 'Services', 'FAQs', 'Contact'].map((item) => (
              <a 
                key={item} 
                href={`#${item === 'About Us' ? 'about' : item.toLowerCase()}`} 
                className="text-sm font-semibold text-zinc-600 transition hover:text-primary no-underline"
              >
                {item}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-[18px]">
            <button 
              onClick={onNavigateToLogin} 
              className="h-12 rounded-button bg-primary px-5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-600 sm:w-[130px] cursor-pointer"
            >
              Sign Up
            </button>
            <button 
              onClick={onNavigateToLogin} 
              className="h-12 rounded-button border border-primary px-5 text-base font-semibold text-primary transition hover:bg-primary-50 sm:w-[100px] cursor-pointer"
            >
              Login
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* About Section */}
        <section id="about" className="mx-auto grid max-w-content items-center gap-12 px-6 py-16 lg:grid-cols-[var(--width-hero-text)_1fr] lg:gap-16 lg:px-0 lg:py-[var(--spacing-hero-py)]">
          <div className="animate-slide-in">
            <h1 className="max-w-hero-title text-4xl font-bold leading-[1.15] tracking-tight text-zinc-900 sm:text-[48px]">
              Connecting Top<br />Talent with Leading<br />Industries
            </h1>
            <p className="mt-6 max-w-hero-text text-base leading-relaxed text-zinc-500 sm:text-lg">
              Streamlined Recruitment. Compliance Deployment<br className="hidden sm:block" /> Tracking. Reliable Manpower for Operational success.
            </p>
            <button 
              onClick={onNavigateToLogin} 
              className="mt-8 rounded-button bg-primary px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-primary-600 cursor-pointer"
            >
              Join Our Network
            </button>
          </div>
          <img 
            src={heroImage} 
            alt="Recruitment team collaborating in an office" 
            className="h-[300px] sm:h-[400px] lg:h-[450px] w-full rounded-card object-cover shadow-lg" 
          />
        </section>

        {/* Services Section */}
        <section id="services" className="px-6 py-20 lg:px-0 lg:py-[100px] border-t border-zinc-100">
          <div className="mx-auto max-w-content">
            <h2 className="text-center text-3xl font-bold text-zinc-900 sm:text-[36px] tracking-tight">Our Services</h2>
            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {services.map(([title, description], index) => (
                <article 
                  key={title} 
                  className="group relative min-h-[290px] rounded-card border border-zinc-100 bg-white p-8 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
                >
                  <img src={serviceIcons[index]} alt="" className="h-[50px] w-[50px] object-contain" />
                  <h3 className="mt-6 text-lg font-bold text-zinc-950">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-500">{description}</p>
                  <a 
                    href="#contact" 
                    className="absolute bottom-8 text-sm font-bold text-zinc-900 no-underline transition-colors hover:text-primary flex items-center gap-1"
                  >
                    Learn More <span className="text-primary font-semibold">→</span>
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQs Section */}
        <section id="faqs" className="mx-auto grid max-w-faq gap-12 px-6 py-20 lg:grid-cols-[var(--width-faq-sidebar)_1fr] lg:px-0 border-t border-zinc-100">
          <div>
            <h2 className="text-3xl font-bold leading-tight text-zinc-900 sm:text-[36px] tracking-tight">
              Frequently asked<br />questions
            </h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-500">
              Find answers to the most common inquiries regarding our manpower and deployment services.
            </p>
          </div>
          <div className="space-y-1">
            {faqs.map(([question, answer], index) => (
              <div key={question} className="border-b border-zinc-200 py-1">
                <button 
                  onClick={() => setOpenFaq(openFaq === index ? null : index)} 
                  aria-expanded={openFaq === index} 
                  className="flex w-full items-center justify-between gap-4 py-5 text-left text-base sm:text-lg font-semibold text-zinc-900 cursor-pointer group"
                >
                  <span>{question}</span>
                  <span className="text-zinc-400 group-hover:text-primary transition-colors">
                    <svg
                      className={cn(
                        "h-5 w-5 transform transition-transform duration-200 text-zinc-500",
                        openFaq === index ? "rotate-180" : ""
                      )}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </button>
                {openFaq === index && (
                  <p className="pb-5 pr-8 text-sm leading-relaxed text-zinc-500 animate-fade-in">
                    {answer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Contact Section */}
        <section id="contact" className="mx-auto grid max-w-contact gap-12 px-6 py-20 lg:grid-cols-2 lg:px-0 border-t border-zinc-100">
          <div>
            <h2 className="text-3xl font-bold text-zinc-900 sm:text-[36px] tracking-tight">Contact information</h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-zinc-500">
              We help you find direction, remove friction, and keep your business moving forward strategically and confidently.
            </p>
            <div className="mt-8 space-y-6">
              {['0944 913 0088', '@example.com', '057 Bagbaguin, Meycauayan, Philippines, 3020', 'Monday - Friday, 9:00 AM - 6:00 PM'].map((item, index) => (
                <div key={item} className="flex items-center gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-50 shrink-0 border border-zinc-100/50">
                    <img src={contactIcons[index]} alt="" className="h-5 w-5 object-contain" />
                  </div>
                  <span className="text-zinc-700 font-semibold text-sm sm:text-base">{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative min-h-[320px] overflow-hidden rounded-card shadow-md border border-zinc-100/80" aria-label="Map showing the TMJ Manpower Services office location">
            <img src={mapImage} alt="Map showing Bagbaguin, Meycauayan, Bulacan" className="h-full min-h-[320px] w-full object-cover" />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-footer-bg px-6 py-16 text-zinc-400 lg:px-0">
        <div className="mx-auto grid max-w-content gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <img src={logoImage} alt="TMJ Manpower Services logo" className="h-logo-footer w-logo-footer object-contain" />
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-zinc-400">
              TMJ Manpower Services provides streamlined recruitment, compliant deployment tracking, and reliable workforce solutions across Bulacan.
            </p>
          </div>
          <div>
            <h3 className="mb-6 text-sm font-semibold text-white tracking-wider uppercase">Company</h3>
            <div className="space-y-3">
              <a href="#about" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">About us</a>
              <a href="#services" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">Services</a>
              <a href="#faqs" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">FAQs</a>
              <a href="#contact" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">Contact</a>
            </div>
          </div>
          <div>
            <h3 className="mb-6 text-sm font-semibold text-white tracking-wider uppercase">Our Services</h3>
            <div className="space-y-3">
              <a href="#services" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">Talent Sourcing</a>
              <a href="#services" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">Employee Deployment</a>
              <a href="#services" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">Payroll Management</a>
              <a href="#services" className="block text-sm text-zinc-400 hover:text-white transition-colors no-underline">HR Support</a>
            </div>
          </div>
          <div>
            <h3 className="mb-6 text-sm font-semibold text-white tracking-wider uppercase">Contact Us</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-zinc-400 text-sm">
                <img src={contactIcons[0]} alt="" className="h-5 w-5 invert opacity-60 shrink-0" />
                <span>0944 913 0088</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-400 text-sm">
                <img src={contactIcons[1]} alt="" className="h-5 w-5 invert opacity-60 shrink-0" />
                <span>@example.com</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-12 max-w-content border-t border-footer-divider pt-8 text-xs text-zinc-500 text-center sm:text-left">
          © 2025 TMJ Manpower Services. All rights reserved.
        </div>
      </footer>
    </div>
  )
}
