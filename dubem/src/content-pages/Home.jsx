import { useEffect, useState } from "react";
import { Link, useNavigate } from "../navigation/router-compat.jsx";
import { getJobs } from "../api/Jobs.js";
import JobCard from "../features/jobs/components/JobCard.jsx";
import Search from "../features/jobs/components/search.jsx";
import useSavedJobs from "../features/jobs/hooks/useSavedJobs.js";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const REGIONS = ["Africa", "Remote-Global", "Europe", "North America", "Asia"];
const CATEGORY_CARDS = [
  { label: "Software and IT", query: "Software", icon: "list" },
  { label: "Sales and marketing", query: "Sales", icon: "send" },
  { label: "Finance and accounting", query: "Finance", icon: "shield" },
  { label: "Education and training", query: "Education", icon: "user" },
  { label: "Engineering", query: "Engineer", icon: "list" },
  { label: "Customer service", query: "Support", icon: "user" },
  { label: "Health and care", query: "Health", icon: "shield" },
  { label: "Operations & project", query: "Operations", icon: "send" },
];
const TYPE_FILTERS = [
  { value: "", label: "All" },
  { value: "job", label: "Jobs" },
  { value: "internship", label: "Internships" },
  { value: "fellowship", label: "Fellowships" },
  { value: "volunteer", label: "Other opportunities" },
];

export default function Home() {
  const saved = useSavedJobs();
  const { role } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [type, setType] = useState("");
  const [jobs, setJobs] = useState([]);
  const [activeTypeTab, setActiveTypeTab] = useState("");
  const [alertEmail, setAlertEmail] = useState("");
  const categoryCount = (keyword) =>
    jobs.filter((job) => `${job.title} ${job.summary || ""}`.toLowerCase().includes(keyword.toLowerCase())).length;
  const filteredHomeJobs = activeTypeTab ? jobs.filter((job) => job.type === activeTypeTab) : jobs;
  const locations = jobs.reduce((counts, job) => {
    const name = job.city && job.country && job.country !== "Remote"
      ? `${job.city}, ${job.country}`
      : job.country || "Remote";
    counts[name] = (counts[name] || 0) + 1;
    return counts;
  }, {});
  const popularLocations = Object.entries(locations)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  useEffect(() => {
    let active = true;
    getJobs()
      .then((data) => {
        if (active) setJobs(data);
      })
      .catch(() => {
        if (active) setJobs([]);
      });
    return () => {
      active = false;
    };
  }, []);

  function search({ q: submittedQ = q, region: submittedRegion = region, type: submittedType = type } = {}) {
    const p = new URLSearchParams();
    if (submittedQ) p.set("q", submittedQ);
    if (submittedRegion) p.set("region", submittedRegion);
    if (submittedType) p.set("type", submittedType);
    navigate(`/opportunities${p.toString() ? `?${p}` : ""}`);
  }

  return (
    <>
      <section className="hero home-hero" aria-label="Search for jobs, internships and fellowships">
        <div className="home-hero-copy">
          <p className="home-hero-eyebrow">Jobs, internships and opportunities</p>
          <h1>Find opportunities that <span>fit your life.</span></h1>
          <p className="sub">Search real listings in Nigeria and around the world. Every organization is checked before it can post.</p>

          <Search
            q={q}
            region={region}
            type={type}
            showType
            inputId="q"
            regionId="region"
            typeId="ptype"
            onQueryChange={setQ}
            onRegionChange={setRegion}
            onTypeChange={setType}
            onSubmit={search}
          />

          <div className="regions" role="group" aria-label="Quick regions">
            {REGIONS.map((r) => (
              <button key={r} aria-pressed="false" onClick={() => navigate(`/opportunities?region=${encodeURIComponent(r)}`)}>{r}</button>
            ))}
          </div>
        </div>
        <div className="home-hero-visual">
          <img src="/img/home-hero.avif" alt="A job seeker searching for opportunities online on a laptop" fetchPriority="high" />
        </div>
      </section>

      <section className="home-trust" aria-label="Why use Dubem">
        <article>
          <span className="home-icon"><Icon name="shield" /></span>
          <div><h2>Verified employers</h2><p>Organizations are checked before they can post.</p></div>
        </article>
        <article>
          <span className="home-icon"><Icon name="bell" /></span>
          <div><h2>Alerts that find you</h2><p>Save a search and get new matches by email.</p></div>
        </article>
        <article>
          <span className="home-icon"><Icon name="send" /></span>
          <div><h2>Apply your way</h2><p>Upload your CV once and apply in the app, or on the employer site.</p></div>
        </article>
      </section>

      <section id="categories" className="home-section" aria-labelledby="home-categories-title">
        <div className="home-section-heading">
          <p className="home-eyebrow">Our categories</p>
          <h2 id="home-categories-title">Browse by category</h2>
          <p>Explore verified openings across industries.</p>
        </div>
        <div className="home-category-grid">
          {CATEGORY_CARDS.map(({ label, query, icon }) => {
            const count = categoryCount(query);
            return (
              <Link className="home-category-card" key={label} to={`/opportunities?q=${encodeURIComponent(query)}`}>
                <span className="home-icon"><Icon name={icon} /></span>
                <span>
                  <b>{label}</b>
                  <small>{count} {count === 1 ? "job" : "jobs"} available</small>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="jobs" className="home-opportunities" aria-labelledby="home-opportunities-title">
        <div className="home-section">
          <div className="home-section-heading">
            <p className="home-eyebrow">Latest opportunities</p>
            <h2 id="home-opportunities-title">Find your next opportunity</h2>
            <p>New listings from verified organizations.</p>
          </div>
          <div className="home-type-pills" role="group" aria-label="Filter latest opportunities by type">
            {TYPE_FILTERS.map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={activeTypeTab === item.value}
                onClick={() => setActiveTypeTab(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {filteredHomeJobs.length ? (
            <div className="home-job-grid">
              {filteredHomeJobs.slice(0, 6).map((job) => (
                <JobCard key={job.slug} job={job} variant="grid" saved={saved.slugs.includes(job.slug)}
                  onToggleSave={saved.toggle} saveError={saved.error} />
              ))}
            </div>
          ) : (
            <p className="home-empty">No opportunities match this category right now. Check back soon.</p>
          )}
          <Link className="btn btn-ghost home-browse-button" to="/opportunities">Browse all opportunities</Link>
        </div>
      </section>

      {(role === "guest" || role === "seeker") && (
        <section className="home-alert-cta">
          <div>
            <h2>Never miss a match</h2>
            <p>Save a search and get an email when new listings match it.</p>
          </div>
          <form
            className="home-alert-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (role === "seeker") {
                navigate("/account/alerts");
              } else {
                const emailParam = alertEmail.trim() ? `?email=${encodeURIComponent(alertEmail.trim())}` : "";
                navigate(`/signup${emailParam}`);
              }
            }}
          >
            <label className="sr" htmlFor="home-alert-email">Email address</label>
            <input
              id="home-alert-email"
              className="input"
              type="email"
              placeholder="Your email address"
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
            />
            <button className="btn btn-primary" type="submit">
              <Icon name="bell" small />Create alert
            </button>
          </form>
        </section>
      )}

      <section id="how-it-works" className="home-section home-how" aria-labelledby="home-how-title">
        <div className="home-section-heading">
          <p className="home-eyebrow">Process</p>
          <h2 id="home-how-title">How it works</h2>
          <p>From sign-up to applying in four steps.</p>
        </div>
        <div className="home-steps">
          {[
            ["01", "Create an account", "Verify your email and upload your CV once."],
            ["02", "Search and filter", "By keyword, city, country or remote."],
            ["03", "Apply", "In the app, or on the employer site."],
            ["04", "Get alerts", "Save a search to hear about new matches."],
          ].map(([number, title, description]) => (
            <article className="home-step" key={number}>
              <span className="home-step-number">{number}</span>
              <span className="home-icon"><Icon name={number === "01" ? "user" : number === "02" ? "search" : number === "03" ? "send" : "bell"} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
        <Link className="btn btn-ghost home-browse-button" to="/how-it-works">See how Dubem works</Link>
      </section>

      {popularLocations.length > 0 && (
        <section className="home-locations" aria-labelledby="home-locations-title">
          <div className="home-section">
            <div className="home-section-heading">
              <p className="home-eyebrow">Location</p>
              <h2 id="home-locations-title">Browse by location</h2>
              <p>Find openings near you, or work from anywhere.</p>
            </div>
            <div className="home-location-grid">
              {popularLocations.map(([name, count]) => (
                <Link
                  className="home-location-card"
                  key={name}
                  to={`/opportunities?q=${encodeURIComponent(name.split(",")[0])}`}
                >
                  <span className="home-icon"><Icon name="pin" /></span>
                  <span><b>{name}</b><small>{count} {count === 1 ? "job" : "jobs"}</small></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="employers" className="home-hiring-cta">
        <p className="home-eyebrow">For employers</p>
        <h2>Hiring? Post a job on Dubem.</h2>
        <p>Create an organization account, get verified, and reach candidates on the web and on our WhatsApp channel.</p>
        <div>
          <Link className="btn btn-white" to={role === "org" ? "/post" : "/for-organizations"}>Post a job</Link>
          <Link className="btn btn-outline-white" to="/for-organizations#listings">See featured listings</Link>
        </div>
      </section>
    </>
  );
}