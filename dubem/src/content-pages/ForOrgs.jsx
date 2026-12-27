import { Link } from "../navigation/router-compat.jsx";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const BENEFITS = [
  ["1", "Verified listings", "Candidates see a Verified badge once your organization is checked."],
  ["2", "Wide reach", "Your job appears on the website and in our WhatsApp channel."],
  ["3", "Simple posting", "A short form, with no lengthy setup."],
  ["4", "Direct applications", "Apply on Dubem or route candidates straight to your email or site."],
];

const STEPS = [
  ["01", "Create an account", "Sign up with your organization email and confirm it."],
  ["02", "Describe the role", "Add the title, location, pay, and how to apply."],
  ["03", "Get verified and live", "We review your listing, then publish and share it."],
];

const REJECTS = [
  "Listings that ask applicants to pay a fee",
  "Requests for ID numbers, bank details, or passwords",
  "Listings with no clear way to apply",
  "The same listing posted more than once",
  "Offers that do not describe a real role",
];

export default function ForOrgs() {
  const { role } = useAuth();
  const canPost = role === "org";

  const action = (white = false, label = "Post a job") =>
    canPost ? (
      <Link className={white ? "btn btn-white" : "btn btn-primary"} to="/post">
        {!white && <Icon name="plus" />}{label}
      </Link>
    ) : (
      <Link className={white ? "btn btn-white" : "btn btn-primary"} to="/signup?role=hire">
        {!white && <Icon name="plus" />}{label}
      </Link>
    );

  return (
    <section className="panel">
      <div className="org-hero">
        <div className="org-hero-split">
          <div>
            <p className="home-eyebrow">For employers</p>
            <h2 style={{ marginTop: 8 }}>Reach candidates who are ready to apply</h2>
            <p>
              Post your opening on Dubem and share it on our website and social channels,
              including WhatsApp. Free for all organizations at launch.
            </p>
            <div className="acts">
              {action()}
              <a className="btn btn-ghost" href="#listings">See listing options</a>
            </div>
            {role === "seeker" && (
              <div className="banner banner-info" style={{ marginTop: 16, maxWidth: 560 }}>
                <Icon name="user" />
                <div>You are signed in as a seeker. To post, create a separate organization account.</div>
              </div>
            )}
          </div>

          <div className="org-hero-card">
            <h3>What every verified employer gets</h3>
            <ul>
              <li>Verified organization badge on all approved listings</li>
              <li>In-app CV collection or external apply link</li>
              <li>Distribution to Dubem&apos;s WhatsApp channel</li>
              <li>Views and apply-click analytics per listing</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="pad org-body" style={{ maxWidth: 1120, marginInline: "auto" }}>
        <div className="home-section-heading" style={{ marginBottom: 8 }}>
          <p className="home-eyebrow">Benefits</p>
          <h2>Why post on Dubem</h2>
        </div>

        <div className="home-steps">
          {BENEFITS.map(([num, title, text]) => (
            <div className="card" key={title}>
              <span className="org-num-badge">{num}</span>
              <h3>{title}</h3>
              <p className="note" style={{ marginTop: 6 }}>{text}</p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="home-section-heading" style={{ marginBottom: 16 }}>
            <p className="home-eyebrow">Simple process</p>
            <h2>Post in three steps</h2>
          </div>
          <div className="org-grid">
            {STEPS.map(([num, title, text]) => (
              <div className="card" key={title}>
                <div className="org-step-num">{num}</div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>

        <div id="listings" style={{ marginTop: 16 }}>
          <div className="home-section-heading" style={{ marginBottom: 8 }}>
            <p className="home-eyebrow">Transparency</p>
            <h2>Listing options</h2>
            <p>Choose how your opening appears to candidates.</p>
          </div>
          <div className="listing-options">
            <div className="listing-tier">
              <h3>Standard</h3>
              <div className="tier-price">Free at launch</div>
              <ul>
                <li>Listed on the Dubem job board</li>
                <li>In-app applications or direct apply link</li>
                <li>Shared on our WhatsApp channel</li>
              </ul>
              {action(false, "Post a job")}
            </div>
            <div className="listing-tier is-featured">
              <h3>Verified &amp; Featured</h3>
              <div className="tier-price">Free for verified orgs</div>
              <ul>
                <li>Everything in Standard</li>
                <li>Verified badge next to your organization name</li>
                <li>Highlighted placement on the board</li>
              </ul>
              {action(false, "Get verified & post")}
            </div>
          </div>
        </div>

        <div className="card" style={{ marginTop: 8 }}>
          <h3>What we reject</h3>
          <ul className="rules">
            {REJECTS.map((r) => (
              <li key={r}><Icon name="x" />{r}</li>
            ))}
          </ul>
        </div>

        <div className="cta-band">
          <div>
            <h3>Ready to hire?</h3>
            <p>Create your employer account and post your first job.</p>
          </div>
          {action(true, "Post a job")}
        </div>
      </div>
    </section>
  );
}
