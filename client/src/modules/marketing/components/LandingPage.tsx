import { useState } from 'react'
import heroImage from '@/assets/landing_hero.png'

interface LandingPageProps {
  onNavigateToLogin: () => void
}

export default function LandingPage({ onNavigateToLogin }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const services = [
    ['Talent Sourcing', 'Discovering and vetting the ideal candidates for your open positions.', '01'],
    ['Worker Deployment', 'Efficiently integrating and placing skilled workforce into your operations.', '02'],
    ['Payroll Management', 'Ensuring timely, accurate, and compliant salary and benefits processing.', '03'],
    ['HR Support', 'Managing workplace compliance, worker relations, and administrative tasks.', '04'],
  ]

  const faqs = [
    ['What are the pre-employment requirements?', 'Applicants should bring a valid government ID, updated resume, and any role-specific certifications.'],
    ['Age limit requirement?', 'Requirements vary by role, but applicants must meet the legal working age for the position.'],
    ['The work location of the jobs?', 'We connect candidates with opportunities across Bulacan and nearby areas.'],
    ['Can I walk in for application?', 'Yes. Our team is available Monday to Friday, 9:00 AM to 6:00 PM.'],
  ]

  return (
    <div className="min-h-screen w-full bg-white font-sans text-zinc-900 overflow-x-hidden">
      <header className="sticky top-0 z-50 border-b border-zinc-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1154px] items-center justify-between px-6 py-4 lg:px-0">
          <a href="#top" className="flex items-center gap-3 no-underline"><span className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-4 border-accent-500 bg-secondary-300 font-extrabold text-red-600 shadow-sm">TMJ</span><span className="text-sm font-medium text-zinc-600 sm:text-base">TMJ Manpower Services</span></a>
          <nav className="hidden items-center gap-8 lg:flex">{['About Us', 'Services', 'FAQs', 'Contact'].map((item) => <a key={item} href={`#${item === 'About Us' ? 'about' : item.toLowerCase()}`} className="text-sm text-zinc-600 transition hover:text-primary">{item}</a>)}</nav>
          <div className="flex items-center gap-2 sm:gap-4"><button onClick={onNavigateToLogin} className="rounded-[10px] bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-600 sm:w-[105px]">Sign Up</button><button onClick={onNavigateToLogin} className="rounded-[10px] border border-primary px-4 py-2.5 text-sm font-medium text-primary transition hover:bg-primary-50 sm:w-[100px]">Login</button></div>
        </div>
      </header>

      <main id="top">
        <section id="about" className="mx-auto grid max-w-[1154px] items-center gap-12 px-6 py-16 lg:grid-cols-[0.95fr_1fr] lg:px-0 lg:py-[100px]"><div className="animate-slide-in"><p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-primary">TMJ Manpower Services</p><h1 className="max-w-[510px] text-4xl font-semibold leading-[1.08] tracking-tight text-black sm:text-5xl">Connecting Top<br />Talent with Leading<br />Industries</h1><p className="mt-6 max-w-[500px] text-base leading-7 text-zinc-600 sm:text-lg">Streamlined Recruitment. Compliance Deployment Tracking. Reliable Manpower for Operational success.</p><button onClick={onNavigateToLogin} className="mt-9 rounded-[10px] bg-primary px-6 py-3 text-base font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-600 hover:shadow-lg">Join Our Network <span aria-hidden="true" className="ml-3">→</span></button></div><img src={heroImage} alt="Recruitment team collaborating in an office" className="h-[300px] w-full rounded-[10px] object-cover shadow-md sm:h-[400px] lg:h-[349px]" /></section>

        <section id="services" className="bg-zinc-50 px-6 py-16 lg:py-20"><div className="mx-auto max-w-[1154px]"><h2 className="text-center text-3xl font-medium text-black sm:text-4xl">Our Services</h2><div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{services.map(([title, description, number]) => <article key={title} className="group relative min-h-[280px] rounded-[10px] border border-zinc-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="text-4xl font-semibold text-primary/20">{number}</span><h3 className="mt-10 text-base font-medium">{title}</h3><p className="mt-3 text-sm leading-6 text-zinc-600">{description}</p><a href="#contact" className="absolute bottom-7 text-sm font-medium text-zinc-800 no-underline transition group-hover:text-primary">Learn More <span className="ml-2">→</span></a></article>)}</div></div></section>

        <section id="faqs" className="mx-auto grid max-w-[1143px] gap-12 px-6 py-20 lg:grid-cols-[350px_1fr] lg:px-0"><div><h2 className="text-3xl font-medium leading-tight text-black sm:text-4xl">Frequently asked<br />questions</h2><p className="mt-5 text-base leading-7 text-zinc-600">Find answers to the most common inquiries regarding our manpower and deployment services.</p></div><div>{faqs.map(([question, answer], index) => <div key={question} className="border-b border-zinc-200"><button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index} className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-medium sm:text-lg"><span>{question}</span><span className="text-xl text-primary">{openFaq === index ? '−' : '+'}</span></button>{openFaq === index && <p className="pb-5 pr-8 text-sm leading-6 text-zinc-600">{answer}</p>}</div>)}</div></section>

        <section id="contact" className="mx-auto grid max-w-[1153px] gap-12 px-6 pb-20 lg:grid-cols-2 lg:px-0"><div><h2 className="text-3xl font-medium text-black sm:text-4xl">Contact information</h2><p className="mt-4 max-w-lg text-sm leading-6 text-zinc-600">We help you find direction, remove friction, and keep your business moving forward strategically and confidently.</p><div className="mt-8 space-y-5 text-sm"><p><span className="mr-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-primary">☎</span>0944 913 0088</p><p><span className="mr-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-primary">@</span>@example.com</p><p><span className="mr-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-primary">⌖</span>057 Bagbaguin, Meycauayan, Philippines, 3020</p><p><span className="mr-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-primary">◷</span>Monday - Friday, 9:00 AM - 6:00 PM</p></div></div><div className="relative min-h-[300px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#e8e5dc]" aria-label="Map showing the TMJ Manpower Services office location"><div className="absolute inset-0 opacity-50" style={{ backgroundImage: 'linear-gradient(28deg, transparent 45%, #b5c6b3 46%, #b5c6b3 48%, transparent 49%), linear-gradient(115deg, transparent 46%, #c6c0ae 47%, #c6c0ae 49%, transparent 50%), linear-gradient(4deg, transparent 60%, #c7d5dc 61%, #c7d5dc 67%, transparent 68%)', backgroundSize: '150px 130px, 180px 160px, 100% 100%' }} /><span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-2xl text-white shadow-lg">⌖</span><span className="absolute bottom-5 left-5 rounded bg-white px-3 py-2 text-xs font-medium shadow">Bagbaguin, Meycauayan</span></div></section>
      </main>

      <footer className="bg-[#0f172b] px-6 py-12 text-zinc-400 lg:px-0"><div className="mx-auto grid max-w-[1154px] gap-10 sm:grid-cols-2 lg:grid-cols-4"><div><span className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-accent-500 bg-secondary-300 font-extrabold text-red-600">TMJ</span><p className="mt-4 max-w-xs text-xs leading-6">TMJ Manpower Services provides streamlined recruitment, compliant deployment tracking, and reliable workforce solutions across Bulacan.</p></div><div><h3 className="mb-4 text-sm font-medium text-white">Company</h3><div className="space-y-3 text-sm"><a href="#about" className="block text-inherit no-underline hover:text-white">About us</a><a href="#services" className="block text-inherit no-underline hover:text-white">Services</a><a href="#faqs" className="block text-inherit no-underline hover:text-white">FAQs</a><a href="#contact" className="block text-inherit no-underline hover:text-white">Contact</a></div></div><div><h3 className="mb-4 text-sm font-medium text-white">Our Services</h3><div className="space-y-3 text-sm"><a href="#services" className="block text-inherit no-underline hover:text-white">Talent Sourcing</a><a href="#services" className="block text-inherit no-underline hover:text-white">Worker Deployment</a><a href="#services" className="block text-inherit no-underline hover:text-white">Payroll Management</a><a href="#services" className="block text-inherit no-underline hover:text-white">HR Support</a></div></div><div><h3 className="mb-4 text-sm font-medium text-white">Contact Us</h3><p className="text-sm leading-6">0944 913 0088<br />@example.com<br />Meycauayan, Bulacan</p></div></div><div className="mx-auto mt-10 max-w-[1154px] border-t border-white/10 pt-6 text-xs">© 2025 TMJ Manpower Services. All rights reserved.</div></footer>
    </div>
  )
}
