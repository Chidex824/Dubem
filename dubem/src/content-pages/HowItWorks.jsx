import { Link } from "../navigation/router-compat.jsx";

const SEEKER_STEPS = [
  ["01", "Search", "Filter by keyword, location, category, and opportunity type."],
  ["02", "Check the badge", "Look for Verified organizations reviewed before going live."],
  ["03", "Apply", "Apply directly on Dubem with your saved CV or on the employer site."],
  ["04", "Stay alerted", "Save searches to get new matches by email or on WhatsApp."],
];

const EMPLOYER_STEPS = [
  ["01", "Create an account", "Sign up with your organization email and confirm it."],
  ["02", "Post your role", "Fill in a short form with the role, location, and pay details."],
  ["03", "Get verified and live", "We review your listing, then publish and share it."],
];

const VERIFIED_CHECKS = [
  "The organization is real and reachable",
  "The contact email matches the organization",
  "The listing does not ask candidates to pay a fee",
  "The role description is clear and complete",
];

const WHATSAPP_CHANNEL_URL = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL?.trim();

export default function HowItWorks() {
  return (
    <section className="panel">
      <div className="how-hero">
        <p className="home-eyebrow">How it works</p>
        <h1>Find the right opportunity, or the right person</h1>
        <p>Dubem lists jobs, internships, fellowships, and volunteer opportunities from verified organizations.</p>
      </div>

      <section className="home-section" aria-labelledby="how-seekers-title">
        <h2 id="how-seekers-title" style={{ fontSize: "2rem", marginBottom: 24 }}>For job seekers</h2>
        <div className="home-steps">
          {SEEKER_STEPS.map(([num, title, text]) => (
            <div className="card" key={title}>
              <div className="org-step-num">{num}</div>
              <h3>{title}</h3>
              <p className="note" style={{ marginTop: 6 }}>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="home-opportunities" aria-labelledby="how-employers-title">
        <div className="home-section">
          <h2 id="how-employers-title" style={{ fontSize: "2rem", marginBottom: 24 }}>For employers</h2>
          <div className="org-grid">
            {EMPLOYER_STEPS.map(([num, title, text]) => (
              <div className="card" key={title}>
                <div className="org-step-num">{num}</div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 20 }}>
            <Link to="/for-organizations" style={{ fontWeight: 600 }}>See employer options</Link>
          </p>
        </div>
      </section>

      <section id="verified" className="home-section" aria-labelledby="how-verified-title">
        <div className="verified-split">
          <div>
            <h2 id="how-verified-title" style={{ fontSize: "2rem" }}>What &ldquo;Verified&rdquo; means</h2>
            <p className="note" style={{ marginTop: 12, fontSize: "1rem", maxWidth: "48ch" }}>
              A Verified badge shows that we checked the organization behind a listing before it went live.
              It helps you avoid fake offers and fee scams.
            </p>
          </div>
          <div className="verified-checklist">
            <h3>Before the badge, we check</h3>
            <ul>
              {VERIFIED_CHECKS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="pad" style={{ maxWidth: 1160, marginInline: "auto", paddingTop: 0 }}>
        <div className="cta-band">
          <div>
            <h3>Start with Dubem today</h3>
            <p>Browse verified listings or follow new ones on WhatsApp.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link className="btn btn-white" to="/opportunities">Browse opportunities</Link>
            {WHATSAPP_CHANNEL_URL && (
              <a
                className="btn btn-whatsapp"
                href={WHATSAPP_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
