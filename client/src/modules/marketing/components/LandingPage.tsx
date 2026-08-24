import { useState } from 'react'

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
    <div className="min-h-screen w-full overflow-x-hidden bg-white text-zinc-900 [font-family:Poppins,sans-serif]">
      <header className="sticky top-0 z-50 border-b border-zinc-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1154px] items-center justify-between px-6 py-4 lg:px-0">
          <a href="#top" className="flex items-center gap-5 no-underline"><img src={logoImage} alt="TMJ Manpower Services logo" className="h-[60px] w-[60px]" /><span className="text-sm text-zinc-600 sm:text-base">TMJ Manpower Services</span></a>
          <nav className="hidden items-center gap-8 lg:flex">{['About Us', 'Services', 'FAQs', 'Contact'].map((item) => <a key={item} href={`#${item === 'About Us' ? 'about' : item.toLowerCase()}`} className="text-sm text-zinc-600 transition hover:text-primary">{item}</a>)}</nav>
          <div className="flex items-center gap-2 sm:gap-[18px]"><button onClick={onNavigateToLogin} className="h-12 rounded-[10px] bg-primary px-5 text-base font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-600 sm:w-[130px]">Sign Up</button><button onClick={onNavigateToLogin} className="h-12 rounded-[10px] border border-primary px-5 text-base font-medium text-primary transition hover:bg-primary-50 sm:w-[100px]">Login</button></div>
        </div>
      </header>

      <main id="top">
        <section id="about" className="mx-auto grid max-w-[1154px] items-center gap-12 px-6 py-16 lg:grid-cols-[532px_1fr] lg:gap-16 lg:px-0 lg:py-[109px]"><div className="animate-slide-in"><h1 className="max-w-[475px] text-4xl font-semibold leading-[0.9] tracking-tight text-black sm:text-[48px]">Connecting Top<br />Talent with Leading<br />Industries</h1><p className="mt-7 max-w-[532px] text-base leading-normal text-zinc-600 sm:text-xl">Streamlined Recruitment. Compliance Deployment<br className="hidden sm:block" /> Tracking. Reliable Manpower for Operational success.</p><button onClick={onNavigateToLogin} className="mt-11 rounded-[10px] bg-primary px-5 py-3 text-base font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-600">Join Our Network</button></div><img src={heroImage} alt="Recruitment team collaborating in an office" className="h-[300px] w-full rounded-[10px] object-cover shadow-md sm:h-[349px]" /></section>

        <section id="services" className="px-6 py-16 lg:px-0 lg:py-[100px]"><div className="mx-auto max-w-[1154px]"><h2 className="text-center text-3xl font-medium text-black sm:text-[32px]">Our Services</h2><div className="mt-12 grid gap-[38px] sm:grid-cols-2 lg:grid-cols-4">{services.map(([title, description], index) => <article key={title} className="group relative min-h-[280px] rounded-[10px] border border-[#e2e8f0] bg-white p-7 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.06)] transition hover:-translate-y-1 hover:shadow-lg"><img src={serviceIcons[index]} alt="" className="h-[50px] w-[50px]" /><h3 className="mt-4 text-base font-medium">{title}</h3><p className="mt-3 text-sm leading-normal text-gray-900">{description}</p><a href="#contact" className="absolute bottom-7 text-sm text-black no-underline transition group-hover:text-primary">Learn More <span className="ml-2">→</span></a></article>)}</div></div></section>

        <section id="faqs" className="mx-auto grid max-w-[1143px] gap-12 px-6 py-20 lg:grid-cols-[350px_1fr] lg:px-0"><div><h2 className="text-3xl font-medium leading-tight text-black sm:text-4xl">Frequently asked<br />questions</h2><p className="mt-5 text-base leading-7 text-zinc-600">Find answers to the most common inquiries regarding our manpower and deployment services.</p></div><div>{faqs.map(([question, answer], index) => <div key={question} className="border-b border-zinc-200"><button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index} className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-medium sm:text-lg"><span>{question}</span><span className="text-xl text-primary">{openFaq === index ? '−' : '+'}</span></button>{openFaq === index && <p className="pb-5 pr-8 text-sm leading-6 text-zinc-600">{answer}</p>}</div>)}</div></section>

        <section id="contact" className="mx-auto grid max-w-[1153px] gap-12 px-6 pb-20 lg:grid-cols-2 lg:px-0"><div><h2 className="text-3xl font-medium text-black sm:text-4xl">Contact information</h2><p className="mt-4 max-w-lg text-sm leading-6 text-zinc-600">We help you find direction, remove friction, and keep your business moving forward strategically and confidently.</p><div className="mt-8 space-y-5 text-sm">{['0944 913 0088', '@example.com', '057 Bagbaguin, Meycauayan, Philippines, 3020', 'Monday - Friday, 9:00 AM - 6:00 PM'].map((item, index) => <p key={item} className="flex items-center"><img src={contactIcons[index]} alt="" className="mr-4 h-10 w-10" />{item}</p>)}</div></div><div className="relative min-h-[300px] overflow-hidden rounded-2xl" aria-label="Map showing the TMJ Manpower Services office location"><img src={mapImage} alt="Map showing Bagbaguin, Meycauayan, Bulacan" className="h-full min-h-[300px] w-full object-cover" /></div></section>
      </main>

      <footer className="bg-[#0f172b] px-6 py-12 text-zinc-400 lg:px-0"><div className="mx-auto grid max-w-[1154px] gap-10 sm:grid-cols-2 lg:grid-cols-4"><div><img src={logoImage} alt="TMJ Manpower Services logo" className="h-20 w-20" /><p className="mt-4 max-w-xs text-xs leading-6">TMJ Manpower Services provides streamlined recruitment, compliant deployment tracking, and reliable workforce solutions across Bulacan.</p></div><div><h3 className="mb-4 text-sm font-medium text-white">Company</h3><div className="space-y-3 text-sm"><a href="#about" className="block text-inherit no-underline hover:text-white">About us</a><a href="#services" className="block text-inherit no-underline hover:text-white">Services</a><a href="#faqs" className="block text-inherit no-underline hover:text-white">FAQs</a><a href="#contact" className="block text-inherit no-underline hover:text-white">Contact</a></div></div><div><h3 className="mb-4 text-sm font-medium text-white">Our Services</h3><div className="space-y-3 text-sm"><a href="#services" className="block text-inherit no-underline hover:text-white">Talent Sourcing</a><a href="#services" className="block text-inherit no-underline hover:text-white">Employee Deployment</a><a href="#services" className="block text-inherit no-underline hover:text-white">Payroll Management</a><a href="#services" className="block text-inherit no-underline hover:text-white">HR Support</a></div></div><div><h3 className="mb-4 text-sm font-medium text-white">Contact Us</h3><p className="text-sm leading-6">0944 913 0088<br />@example.com<br />Meycauayan, Bulacan</p></div></div><div className="mx-auto mt-10 max-w-[1154px] border-t border-white/10 pt-6 text-xs">© 2025 TMJ Manpower Services. All rights reserved.</div></footer>
    </div>
  )
}
