interface LandingPageProps {
  onNavigateToLogin: () => void
}

export default function LandingPage({ onNavigateToLogin }: LandingPageProps) {
  return (
    <div className="landing-container-main">
      {/* Navigation Header */}
      <header className="landing-header">
        <div className="landing-logo-container">
          <div className="landing-logo-badge">
            <span className="landing-logo-text-inside">TMJ</span>
          </div>
          <span className="landing-logo-label">TMJ Manpower Services</span>
        </div>

        <nav className="landing-nav-links">
          <a href="#about" className="landing-nav-item">About Us</a>
          <a href="#services" className="landing-nav-item">Services</a>
          <a href="#faqs" className="landing-nav-item">FAQs</a>
          <a href="#contact" className="landing-nav-item">Contact</a>
        </nav>

        <div className="landing-auth-buttons">
          <button onClick={onNavigateToLogin} className="landing-btn-signup">Sign Up</button>
          <button onClick={onNavigateToLogin} className="landing-btn-login">Login</button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="landing-hero-section">
        <div className="landing-hero-left">
          <h1 className="landing-hero-title">
            Connecting Top<br />
            Talent with Leading<br />
            Industries
          </h1>
          <p className="landing-hero-subtitle">
            Streamlined Recruitment. Compliance Deployment<br />
            Tracking. Reliable Manpower for Operational success.
          </p>
          <button onClick={onNavigateToLogin} className="landing-btn-cta">
            Join Our Network
          </button>
        </div>

        <div className="landing-hero-right">
          <div className="landing-hero-image" />
        </div>
      </main>
    </div>
  )
}
