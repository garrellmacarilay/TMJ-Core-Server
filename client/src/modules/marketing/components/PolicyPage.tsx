import { useEffect, type ReactNode } from 'react'
import './LandingPage.css'

// DRAFT, not approved. Every statement was checked against the code or docs/TMJ_Core_PRD.md. When a feature, role or
// service provider changes, change the text too. Facts nobody has confirmed stay visible as [TO CONFIRM: ...].

export type PolicyPageName = 'privacy' | 'terms' | 'data-deletion'

const titles: Record<PolicyPageName, string> = {
  privacy: 'Privacy Policy',
  terms: 'Terms of Use',
  'data-deletion': 'Data Deletion',
}
const pages = Object.keys(titles) as PolicyPageName[]
const linkClass = 'font-medium text-[#a33000]! underline!'

function Confirm({ children }: { children: string }) {
  return <mark className="rounded bg-amber-200 px-1 text-black">[TO CONFIRM: {children}]</mark>
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-6">{children}</ul>
}

function Office() {
  return (
    <address className="not-italic">
      TMJ Manpower Services<br />
      60 Bagbaguin Rd, Meycauayan, 3020 Bulacan<br />
      Phone: <a className={linkClass} href="tel:+639449130088">0944 913 0088</a><br />
      Office hours: Monday to Friday, 9:00 AM to 6:00 PM<br />
      Email: <Confirm>office email address</Confirm>
    </address>
  )
}

function Privacy() {
  return (
    <>
      <p>
        This page explains what personal information TMJ Core collects, why, and who can see it. TMJ Core is the website
        TMJ Manpower Services uses for job applications, worker records and compliance documents.
      </p>
      <Section title="Who is responsible">
        <p>
          TMJ Manpower Services runs TMJ Core. <Confirm>registered business name, and the person or office that handles privacy questions</Confirm>
        </p>
      </Section>
      <Section title="Information we collect">
        <List>
          <li><strong>Account:</strong> your name, email address, role and account status. Supabase Auth handles your password.</li>
          <li>
            <strong>Facebook login, if you use it:</strong> the name, email address and profile picture link that Facebook
            shares with our login provider, Supabase, and an ID that links your Facebook login to your account. We do not
            ask Facebook for your friends, posts or messages.
          </li>
          <li>
            <strong>Application:</strong> birth date and place, gender, civil status, nationality, religion, blood type,
            height, weight, home address, contact number, languages, education, training and past jobs.
          </li>
          <li>
            <strong>Other people you name:</strong> your parents, spouse and emergency contact. Please tell them that you
            gave us their details.
          </li>
          <li><strong>Government ID numbers:</strong> SSS, PhilHealth, Pag-IBIG and TIN.</li>
          <li>
            <strong>Documents you upload:</strong> for example your resume, ID picture, government IDs, school records, NBI,
            police and barangay clearances, medical certificate, drug test result, and birth or marriage certificate.
          </li>
          <li>
            <strong>Work records, if you are hired:</strong> employee number, position, client factory, contract dates,
            deployment status and the status of your requirements.
          </li>
          <li><strong>Profile photo:</strong> only if a worker or staff member adds one.</li>
          <li>
            <strong>Activity records:</strong> changes made in the system, who made them, when, and the internet (IP)
            address used.
          </li>
        </List>
        <p>Some of this, such as your religion, health documents and government ID numbers, is sensitive. Please upload only what is asked for.</p>
      </Section>
      <Section title="Why we use it">
        <List>
          <li>To create your account and let you log in.</li>
          <li>To review your application and tell you the result.</li>
          <li>To keep worker, contract and deployment records.</li>
          <li>To track requirements and warn about missing or expiring documents.</li>
          <li>To prepare IDs, Certificates of Employment, Dispatch Forms and Dispatch Slips.</li>
          <li>To give TMJ management reports about workers and client factories.</li>
          <li>To keep a record of who changed what.</li>
        </List>
        <p><Confirm>the legal basis for each use, and how consent is collected. The application form does not ask for privacy consent today</Confirm></p>
      </Section>
      <Section title="Who can see it">
        <List>
          <li><strong>Applicants</strong> see only their own application, documents and notifications.</li>
          <li><strong>Deployed Workers</strong> see only their own records.</li>
          <li>
            <strong>HR Staff</strong> see applications, uploaded documents, worker records and government ID numbers, because
            they review applications and keep the records.
          </li>
          <li>
            <strong>HR Managers</strong> see worker records, including workers&apos; government ID numbers, and activity
            records, and they manage user accounts. They cannot open applications under review.
          </li>
          <li>
            <strong>The Agency Owner</strong> has view-only dashboards, reports and contract renewals, which can include worker
            names. The Owner cannot see government ID numbers or applications.
          </li>
        </List>
        <p>
          TMJ Core does not send your information to SSS, PhilHealth, Pag-IBIG or DMW systems.{' '}
          <Confirm>what TMJ gives to client factories or government offices outside this website, such as printed forms</Confirm>
        </p>
      </Section>
      <Section title="Companies that help run the website">
        <List>
          <li><strong>Supabase:</strong> login and database.</li>
          <li><strong>Backblaze B2:</strong> storage for uploaded documents and photos.</li>
          <li><strong>Render:</strong> runs the server.</li>
          <li><strong>Vercel:</strong> hosts the website.</li>
          <li><strong>Facebook (Meta):</strong> only if you choose Login with Facebook.</li>
          <li><strong>Google:</strong> fonts on the website and the map on the home page. Your browser connects to Google to load them.</li>
        </List>
        <p>
          These companies may keep data outside the Philippines.{' '}
          <Confirm>the countries where the live database and document storage are located, and the company that sends account emails</Confirm>
        </p>
      </Section>
      <Section title="How we protect it">
        <List>
          <li>Each role can open only what it is allowed to. The server and the database both check this.</li>
          <li>Government ID numbers are encrypted in the database. Activity records show only the last four characters.</li>
          <li>Uploaded documents are in private storage and open only through links that expire within 15 minutes.</li>
          <li>You are signed out after 15 minutes without activity.</li>
          <li>Changes to records are logged.</li>
        </List>
        <p>No website can promise perfect security. Keep your password private and log out on shared devices.</p>
      </Section>
      <Section title="What is saved in your browser">
        <p>
          Your browser stores what keeps you logged in and a few display settings. We do not use advertising or visitor
          tracking tools.
        </p>
      </Section>
      <Section title="How long we keep it">
        <p>
          Records of workers who are no longer active are archived, not erased.{' '}
          <Confirm>how long applications, documents, worker records and activity records are kept</Confirm>
        </p>
      </Section>
      <Section title="Your rights">
        <p>Under the Data Privacy Act of 2012 (Republic Act No. 10173), you have the right to:</p>
        <List>
          <li>be told how your personal information is used;</li>
          <li>see the information we hold about you and get a copy;</li>
          <li>have wrong information corrected;</li>
          <li>object to its use, or ask us to block or delete it, in the cases the law allows;</li>
          <li>claim compensation for damage caused by wrong or unlawful use; and</li>
          <li>file a complaint with the National Privacy Commission.</li>
        </List>
        <p>
          To use these rights, contact the office below. To ask for deletion, see{' '}
          <a className={linkClass} href="/data-deletion">Data Deletion</a>.
        </p>
      </Section>
      <Section title="Contact us"><Office /></Section>
    </>
  )
}

function Terms() {
  return (
    <>
      <p>These terms are for everyone who uses TMJ Core, the website of TMJ Manpower Services for job applications and worker records.</p>
      <Section title="Your account">
        <List>
          <li>Applicants can sign up with an email address or continue with Facebook.</li>
          <li>Facebook login is for Applicants and Deployed Workers only. HR and Owner accounts use email and password.</li>
          <li>Use your own name and an email address you can open.</li>
          <li>Keep your password private, and tell the office if you think someone else used your account.</li>
          <li>TMJ can deactivate an account. A deactivated account cannot open records.</li>
        </List>
        <p><Confirm>minimum age and other rules on who may apply</Confirm></p>
      </Section>
      <Section title="Your application">
        <List>
          <li>Before you submit, you must certify that your information and documents are true, accurate and complete.</li>
          <li>Upload only documents that belong to you. Files must be PDF, JPG or PNG, up to 10 MB each.</li>
          <li>HR Staff review each application and may approve it, reject it, or ask you to replace a document.</li>
          <li>Creating an account or submitting an application does not guarantee a job.</li>
        </List>
      </Section>
      <Section title="Using the website properly">
        <p>Please do not:</p>
        <List>
          <li>use another person&apos;s account or pretend to be someone else;</li>
          <li>upload false documents or harmful files;</li>
          <li>try to open records that are not yours; or</li>
          <li>try to break, overload or get around the security of the website.</li>
        </List>
      </Section>
      <Section title="When the website is not available">
        <p>TMJ Core needs an internet connection and may sometimes be unavailable. If you cannot use it, contact the office.</p>
      </Section>
      <Section title="Your personal information">
        <p>The <a className={linkClass} href="/privacy">Privacy Policy</a> explains what we collect and who can see it.</p>
      </Section>
      <Section title="Other terms">
        <p><Confirm>responsibility and liability, governing law, and how changes to these terms are announced</Confirm></p>
      </Section>
      <Section title="Contact us"><Office /></Section>
    </>
  )
}

function DataDeletion() {
  return (
    <>
      <p>
        You can ask TMJ Manpower Services to delete your TMJ Core account and personal information. There is no delete button
        for this on the website, so please contact the office.
      </p>
      <Section title="How to ask">
        <ol className="flex list-decimal flex-col gap-2 pl-6">
          <li>Call or visit the office using the details below.</li>
          <li>Say that you want your TMJ Core data deleted.</li>
          <li>Give your full name and the email address on your account. If you used Facebook, say so.</li>
        </ol>
        <p>Do not send your password or government ID numbers with your request.</p>
        <p><Confirm>how TMJ checks who is asking, and how and when it replies</Confirm></p>
        <Office />
      </Section>
      <Section title="If you used Facebook to log in">
        <p>
          You can also remove TMJ Core from your Facebook account. In Facebook, open Settings, find Apps and Websites, choose
          TMJ Core and select Remove. <Confirm>the app name shown on Facebook</Confirm>
        </p>
        <p>
          This disconnects Facebook but does not delete what is already saved in TMJ Core, including your name, email address
          and profile picture link. To delete those, follow the steps above.
        </p>
      </Section>
      <Section title="What happens to your data">
        <List>
          <li>An HR Manager can delete a login account. Its profile photo in TMJ Core is deleted with it.</li>
          <li>
            Submitted applications and uploaded documents need separate handling. Deleting the login alone does not delete
            the uploaded files.
          </li>
          <li>The activity record of a deleted account keeps the person&apos;s name and role, to show what was done.</li>
        </List>
        <p>
          <Confirm>the steps for deleting submitted applications and documents, which records TMJ must keep and why, and for how long</Confirm>
        </p>
      </Section>
      <p>See the <a className={linkClass} href="/privacy">Privacy Policy</a> for your rights and what we collect.</p>
    </>
  )
}

const bodies: Record<PolicyPageName, () => ReactNode> = { privacy: Privacy, terms: Terms, 'data-deletion': DataDeletion }

export default function PolicyPage({ page }: { page: PolicyPageName }) {
  const Body = bodies[page]
  useEffect(() => { document.title = `${titles[page]} | TMJ Manpower Services` }, [page])

  return (
    <div className="landing-page flex min-h-screen flex-col">
      <a className="landing-skip" href="#policy">Skip to content</a>
      <header className="landing-header landing-container">
        <a href="/" className="landing-brand">
          <img src="/images/landing/f4d58.png" width="60" height="60" alt="" />
          <span>TMJ Manpower Services</span>
        </a>
        <a href="/" className={linkClass}><span aria-hidden="true">← </span>Back to home</a>
      </header>
      <main id="policy" className="landing-container flex-1 py-12">
        <div className="mx-auto flex max-w-3xl flex-col gap-8 break-words">
          <p role="note" className="rounded-lg border border-amber-500 bg-amber-50 p-4">
            <strong>Draft for review.</strong> TMJ Manpower Services has not approved this page yet. Items marked [TO CONFIRM] are still missing.
          </p>
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold sm:text-4xl">{titles[page]}</h1>
            <p>Effective date: <Confirm>date of approval</Confirm></p>
          </div>
          <Body />
        </div>
      </main>
      <footer className="landing-footer mt-0!">
        <nav aria-label="Policies" className="landing-container flex-row! flex-wrap">
          {pages.map((name) => <a key={name} href={`/${name}`} aria-current={name === page ? 'page' : undefined}>{titles[name]}</a>)}
        </nav>
      </footer>
    </div>
  )
}
