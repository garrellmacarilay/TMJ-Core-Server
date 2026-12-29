import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Card from '@/components/Card'
import ErrorText from '@/shared/components/ErrorText'
import { fetchFaqAnswers } from '../api/marketing.api'
import './LandingPage.css'

const asset = (name: string) => `/images/landing/${name}`
// Hero width per the LandingPage.css breakpoints, so phones get the 800w file (about half the bytes) instead of 1200w.
// No <link rel="preload"> for it in index.html: on slow 4G that took bandwidth from the JS and delayed first paint.
const heroSizes = '(max-width: 640px) 100vw, (max-width: 1199px) max(50vw, 524px), 558px'
const links = [['About Us', 'about'], ['Services', 'services'], ['FAQs', 'faqs'], ['Contact', 'contact']]
const services = [
  ['Talent Sourcing', 'Discovering and vetting the ideal candidates for your open positions.', '2b381.svg'],
  ['Employee Deployment', 'Efficiently integrating and placing skilled workforce into your operations.', '340c7.svg'],
  ['Payroll Management', 'Ensuring timely, accurate, and compliant salary and benefits processing.', 'bb9f6.svg'],
  ['HR Support', 'Managing workplace compliance, employee relations, and administrative tasks.', 'b2a62.svg'],
]
// Shown by every card's Learn More (SCRUM-10). Wording approved by Gar on 2026-12-11; change only with approval.
const serviceDetails = "TMJ Manpower Services sources and screens qualified applicants through our online application portal, then matches and deploys them to our partner client companies. Our HR department keeps each worker's records, documents and deployment status organized and up to date in one place."
const faqs = [
  ['requirements', 'What are the pre-employment requirements?'],
  ['age', 'Age limit requirement?'],
  ['location', 'The work location of the jobs?'],
  ['walkIn', 'Can I walk in for application?'],
] as const
// Search by the business listing, not the street address: Google only resolves the address to the
// barangay, but the listing pins TMJ's office on Bagbaguin Road (SCRUM-13).
const mapQuery = 'TMJ+Manpower+Services,+Bagbaguin+Rd,+Meycauayan,+Bulacan'
const mapUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`
const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&z=17&output=embed`
const contacts = [
  { text: '0944 913 0088', icon: '2ed89.svg', href: 'tel:+639449130088' },
  { text: '@example.com', icon: 'c6c86.svg' },
  { text: '60 Bagbaguin Rd, Meycauayan, 3020 Bulacan', icon: 'da82b.svg', href: mapUrl },
  { text: 'Monday - Friday, 9:00 AM - 6:00 PM', icon: '7668d.svg' },
]

interface LandingPageProps {
  onNavigateToLogin: () => void
  onNavigateToSignup: () => void
}

export default function LandingPage({ onNavigateToLogin, onNavigateToSignup }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<string | null>(null)
  const answers = useQuery({ queryKey: ['marketing', 'faqs'], queryFn: fetchFaqAnswers, staleTime: 300_000, retry: 1 })

  return (
    <div className="landing-page" id="top">
      <a className="landing-skip" href="#about">Skip to content</a>
      <header className="landing-header landing-container">
        <a href="#top" className="landing-brand">
          <img src={asset('f4d58.png')} width="60" height="60" alt="TMJ logo" />
          <span>TMJ Manpower Services</span>
        </a>
        <nav aria-label="Main navigation">
          {links.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <div className="landing-actions">
          <button className="landing-button landing-signup" onClick={onNavigateToSignup}>Sign Up</button>
          <button className="landing-button landing-login" onClick={onNavigateToLogin}>Login</button>
        </div>
      </header>
      <main>
        <section id="about" className="landing-hero landing-container" aria-labelledby="landing-title">
          <div>
            <h1 id="landing-title">Connecting Top<br />Talent with Leading<br />Industries</h1>
            <p>Streamlined Recruitment. Compliance Deployment<br className="landing-desktop-break" /> Tracking. Reliable Manpower for Operational success.</p>
            <button className="landing-button landing-join" onClick={onNavigateToSignup}>Join Our Network</button>
          </div>
          <img className="landing-hero-image" src={asset('dc0ef.webp')} srcSet={`${asset('dc0ef-800.webp')} 800w, ${asset('dc0ef.webp')} 1200w`} sizes={heroSizes} width="558" height="349" alt="TMJ Manpower Services team gathered at a business event" fetchPriority="high" />
        </section>
        <section id="services" className="landing-services landing-container" aria-labelledby="services-title">
          <h2 id="services-title">Our Services</h2>
          <div className="landing-service-grid">
            {services.map(([title, description, icon]) => (
              <Card key={title} variant="outline" className="landing-service-card">
                <img className="landing-service-icon" src={asset(icon)} alt="" />
                <h3>{title}</h3>
                <p>{description}</p>
                <details className="landing-service-more">
                  <summary aria-label={`Learn more about ${title}`}>Learn More <img src={asset('3e2f7.svg')} width="17" height="8" alt="" /></summary>
                  <p>{serviceDetails}</p>
                </details>
              </Card>
            ))}
          </div>
        </section>
        <section id="faqs" className="landing-faq landing-container" aria-labelledby="faq-title">
          <div>
            <h2 id="faq-title">Frequently asked<br />questions</h2>
            <p>Find answers to the most common inquiries regarding our manpower and deployment services.</p>
          </div>
          <div className="landing-faq-list">
            {faqs.map(([id, question]) => (
              <div key={id}>
                <h3><button id={`faq-${id}`} aria-expanded={openFaq === id} aria-controls={`answer-${id}`} onClick={() => setOpenFaq(openFaq === id ? null : id)}>
                  {question}<img src={asset('2fe14.svg')} width="20" height="11" alt="" />
                </button></h3>
                <div id={`answer-${id}`} hidden={openFaq !== id} aria-labelledby={`faq-${id}`} className="landing-answer" aria-live="polite">
                  {answers.isPending ? <p>Loading answer…</p> : answers.isError ? <><ErrorText>Unable to load answers.</ErrorText><button className="landing-retry" onClick={() => answers.refetch()}>Try again</button></> : <p>{answers.data[id]}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
        <section id="contact" className="landing-contact landing-container" aria-labelledby="contact-title">
          <div>
            <h2 id="contact-title">Contact information</h2>
            <p>We help you find direction, remove friction, and keep your business moving forward-strategically and confidently</p>
            <ul>{contacts.map(({ text, icon, href }) => <li key={text}><img src={asset(icon)} width="40" height="40" alt="" />{href ? <a href={href}>{text}</a> : <span>{text}</span>}</li>)}</ul>
          </div>
          <div className="landing-map">
            <iframe src={mapEmbedUrl} title="Interactive map of the TMJ office in Bagbaguin, Meycauayan, Bulacan" loading="lazy" allowFullScreen />
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-columns">
            <div className="landing-footer-about">
              <img src={asset('df22f.png')} width="80" height="80" alt="TMJ logo" />
              <p>TMJ Manpower Services provides streamlined recruitment, compliant deployment tracking, and reliable workforce solutions across Bulacan.</p>
            </div>
            <nav aria-label="Company"><h3>Company</h3>{links.map(([label, id]) => <a key={id} href={`#${id}`}>{label === 'About Us' ? 'About us' : label}</a>)}</nav>
            <nav aria-label="Our services"><h3>Our Services</h3>{services.map(([title]) => <a key={title} href="#services">{title}</a>)}</nav>
            <div className="landing-footer-contact"><h3>Contact Us</h3><a href="tel:+639449130088"><img src={asset('5dce6.svg')} width="22" height="22" alt="" />0944 913 0088</a><span><img src={asset('02ef3.svg')} width="22" height="18" alt="" />@example.com</span></div>
          </div>
          <div className="landing-footer-divider"><img src={asset('23e3e.svg')} width="1152" height="1" alt="" /></div>
          <p className="landing-copyright"><img src={asset('de242.svg')} width="18" height="18" alt="Copyright" />2026 TMJ Manpower Services. All rights reserved.</p>
          <nav aria-label="Policies" className="mt-4 flex-row! flex-wrap">
            <a href="/privacy">Privacy Policy</a>
            <a href="/terms">Terms of Use</a>
            <a href="/data-deletion">Data Deletion</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
