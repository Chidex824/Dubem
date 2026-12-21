import { useEffect, useState } from "react";
import { Link, useNavigate } from "../navigation/router-compat.jsx";
import { getJobs, suggestJobs } from "../api/Jobs.js";
import JobCard from "../features/jobs/components/JobCard.jsx";
import useSavedJobs from "../features/jobs/hooks/useSavedJobs.js";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const REGIONS = ["Africa", "Remote-Global", "Europe", "North America", "Asia"];
const OPPORTUNITY_TYPES = [
  { label: "Jobs", type: "job", to: "/jobs", icon: "list" },
  { label: "Internships", type: "internship", to: "/internships", icon: "user" },
  { label: "Fellowships", type: "fellowship", to: "/fellowships", icon: "shield" },
  { label: "Other opportunities", type: "volunteer", to: "/opportunities?type=volunteer", icon: "send" },
];

export default function Home() {
  const saved = useSavedJobs();
  const { role } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [type, setType] = useState("");
  const [jobs, setJobs] = useState([]);
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      suggestJobs(trimmed, { signal: controller.signal })
        .then(setSuggestions)
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);
  const visibleSuggestions = q.trim().length >= 2 ? suggestions : [];
  const typeCounts = jobs.reduce((counts, job) => {
    counts[job.type] = (counts[job.type] || 0) + 1;
    return counts;
  }, {});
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

  function search(e) {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (region) p.set("region", region);
    if (type) p.set("type", type);
    navigate(`/opportunities${p.toString() ? `?${p}` : ""}`);
  }

  return (
    <>
      <section className="hero home-hero" aria-label="Search for jobs, internships and fellowships">
        <div className="home-hero-copy">
          <p className="home-hero-eyebrow">Jobs, internships and opportunities</p>
          <h1>Find opportunities that <span>fit your life.</span></h1>
          <p className="sub">Search real listings in Nigeria and around the world. Every organization is checked before it can post.</p>

          <form className="searchbar" role="search" onSubmit={search}>
            <label className="sr" htmlFor="q">Search</label>
            <input className="input" id="q" type="search" list="home-q-suggestions" autoComplete="off"
                   placeholder="Job title, skill or organization"
                   value={q} onChange={(e) => setQ(e.target.value)} />
            <datalist id="home-q-suggestions">
              {visibleSuggestions.map((s) => (
                <option key={s.slug} value={s.title}>{s.org ? `${s.title} — ${s.org}` : s.title}</option>
              ))}
            </datalist>

            <label className="sr" htmlFor="region">Region</label>
            <select className="select" id="region" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Anywhere</option>
              {REGIONS.map((r) => <option key={r}>{r}</option>)}
            </select>

            <label className="sr" htmlFor="ptype">Type</label>
            <select className="select" id="ptype" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              <option value="job">Jobs</option>
              <option value="internship">Internships</option>
              <option value="fellowship">Fellowships</option>
              <option value="volunteer">Volunteer</option>
            </select>

            <button className="btn btn-primary" type="submit"><Icon name="search" />Search</button>
          </form>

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
          <div><h2>Verified organizations</h2><p>Listings are reviewed before they go live.</p></div>
        </article>
        <article>
          <span className="home-icon"><Icon name="bell" /></span>
          <div><h2>Alerts that find you</h2><p>Save a search and hear about new matches.</p></div>
        </article>
        <article>
          <span className="home-icon"><Icon name="send" /></span>
          <div><h2>Apply your way</h2><p>Apply on Dubem or through the employer.</p></div>
        </article>
      </section>

      <section className="home-section home-categories" aria-labelledby="home-categories-title">
        <div className="home-section-heading">
          <p className="home-eyebrow">Explore opportunities</p>
          <h2 id="home-categories-title">Find your next step</h2>
          <p>Browse verified openings by opportunity type.</p>
        </div>
        <div className="home-category-grid">
          {OPPORTUNITY_TYPES.map(({ label, type: opportunityType, to, icon }) => (
            <Link className="home-category-card" key={label} to={to}>
              <span className="home-icon"><Icon name={icon} /></span>
              <span><b>{label}</b><small>{typeCounts[opportunityType] || 0} available</small></span>
              <Icon name="chev" small />
            </Link>
          ))}
          <Link className="home-category-card" to="/courses">
            <span className="home-icon"><Icon name="upload" /></span>
            <span><b>Courses &amp; skills</b><small>Explore learning resources</small></span>
            <Icon name="chev" small />
          </Link>
        </div>
      </section>

      <section className="home-opportunities" aria-labelledby="home-opportunities-title">
        <div className="home-section">
          <div className="home-section-heading">
            <p className="home-eyebrow">Freshly reviewed</p>
            <h2 id="home-opportunities-title">Latest opportunities</h2>
            <p>New openings from verified organizations.</p>
          </div>
          <nav className="home-type-links" aria-label="Filter opportunities by type">
            <Link to="/opportunities">All</Link>
            <Link to="/jobs">Jobs</Link>
            <Link to="/internships">Internships</Link>
            <Link to="/fellowships">Fellowships</Link>
          </nav>
          {jobs.length ? (
            <div className="home-job-grid">
              {jobs.slice(0, 6).map((job) => (
                <JobCard key={job.slug} job={job} saved={saved.slugs.includes(job.slug)}
                  onToggleSave={saved.toggle} saveError={saved.error} />
              ))}
            </div>
          ) : (
            <p className="home-empty">No opportunities are available right now. Check back soon.</p>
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
          <Link className="btn btn-primary" to={role === "seeker" ? "/account/alerts" : "/signup"}>
            <Icon name="bell" small />Create an alert
          </Link>
        </section>
      )}

      <section id="how-it-works" className="home-section home-how" aria-labelledby="home-how-title">
        <div className="home-section-heading">
          <p className="home-eyebrow">Simple and straightforward</p>
          <h2 id="home-how-title">How it works</h2>
          <p>From creating an account to finding your next opportunity.</p>
        </div>
        <div className="home-steps">
          {[
            ["01", "Create an account", "Set up your seeker profile and upload your CV."],
            ["02", "Search and explore", "Browse openings by role, type, or location."],
            ["03", "Apply", "Follow the application instructions on each listing."],
            ["04", "Get alerts", "Save searches to hear when new matches arrive."],
          ].map(([number, title, description]) => (
            <article className="home-step" key={number}>
              <span className="home-step-number">{number}</span>
              <span className="home-icon"><Icon name={number === "01" ? "user" : number === "02" ? "search" : number === "03" ? "send" : "bell"} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      {popularLocations.length > 0 && (
        <section className="home-locations" aria-labelledby="home-locations-title">
          <div className="home-section">
            <div className="home-section-heading">
              <p className="home-eyebrow">Find something nearby</p>
              <h2 id="home-locations-title">Browse by location</h2>
              <p>Explore places with current openings.</p>
            </div>
            <div className="home-location-grid">
              {popularLocations.map(([name, count]) => (
                <Link
                  className="home-location-card"
                  key={name}
                  to={`/opportunities?q=${encodeURIComponent(name.split(",")[0])}`}
                >
                  <span className="home-icon"><Icon name="pin" /></span>
                  <span><b>{name}</b><small>{count} {count === 1 ? "opening" : "openings"}</small></span>
                  <Icon name="chev" small />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="home-hiring-cta">
        <p className="home-eyebrow">For organizations</p>
        <h2>Hiring? Find your next great candidate on Dubem.</h2>
        <p>Create an organization account and share your opportunity with job seekers.</p>
        <div>
          <Link className="btn btn-white" to="/signup">Post an opportunity</Link>
          <Link className="btn btn-outline-white" to="/opportunities">See featured listings</Link>
        </div>
      </section>
    </>
  );
}