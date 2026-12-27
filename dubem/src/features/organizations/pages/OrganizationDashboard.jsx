import { useEffect, useState } from "react";
import countryToCurrency from "country-to-currency";
import Icon from "../../../components/Icon.jsx";
import Field from "../../../components/Field.jsx";
import { useAuth } from "../../../auth/AuthContext.jsx";
import { Link } from "../../../navigation/router-compat.jsx";
import {
  FREE_STARTER_LIMIT,
  currencyForEmployerCountry,
  formatPlanPrice,
} from "../pricing.js";
import {
  applications,
  downloadApplicationFile,
  myListings,
  postListing,
  updateApplicationStatus,
} from "../../../api/client.js";

const TYPES = ["Job", "Internship", "Fellowship", "Volunteer"];
const MODES = ["Remote", "Hybrid", "Onsite"];
const REGION_NAMES = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRY_OPTIONS = Object.entries(countryToCurrency)
  .map(([code, currency]) => ({ name: REGION_NAMES.of(code), currency }))
  .filter(({ name, currency }) => name && currency && name.length !== 2)
  .sort((a, b) => a.name.localeCompare(b.name));
const CURRENCY_CODES = [...new Set(Object.values(countryToCurrency))].sort();
const CURRENCY_OPTIONS = CURRENCY_CODES.map((currency) => {
  const symbol = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).formatToParts(0).find((part) => part.type === "currency")?.value;
  return { code: currency, label: `${currency} (${symbol})` };
});
const COUNTRY_BY_NAME = new Map(COUNTRY_OPTIONS.map((country) => [country.name.toLowerCase(), country]));
const COUNTRY_ALIASES = {
  uk: "united kingdom",
  "u.k.": "united kingdom",
  usa: "united states",
  "u.s.": "united states",
  "united states of america": "united states",
  uae: "united arab emirates",
};
const APPLICATION_STATUSES = [
  ["submitted", "Submitted"],
  ["under_review", "Under review"],
  ["shortlisted", "Shortlisted"],
  ["rejected", "Not selected"],
  ["hired", "Hired"],
];

function normalizedCountryName(country) {
  const normalized = String(country || "").trim().toLowerCase();
  return COUNTRY_ALIASES[normalized] || normalized;
}

function currencyForCountry(country) {
  if (country === "Remote-Global" || country === "Remote") return "USD";
  return COUNTRY_BY_NAME.get(normalizedCountryName(country))?.currency || "";
}

function countryNameForOrganization(country) {
  const normalized = normalizedCountryName(country);
  return COUNTRY_BY_NAME.get(normalized)?.name || String(country || "").trim() || "Remote-Global";
}

function blankListingForm(organizationCountry = "") {
  const country = countryNameForOrganization(organizationCountry);
  return {
    type: "Job", mode: "Remote", title: "", country, city: "",
    pay: "", payCurrency: currencyForCountry(country), close: "", desc: "", link: "",
    applicationMethod: "external",
  };
}

export default function Post() {
  const { user } = useAuth();
  const [form, setForm] = useState(() => blankListingForm(user?.organization?.country));
  const [whatsapp, setWhatsapp] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [listings, setListings] = useState([]);
  const [applicationItems, setApplicationItems] = useState([]);
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(true);

  const set = (e) => {
    const { name, value } = e.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "country" ? { payCurrency: currencyForCountry(value) } : {}),
    }));
  };

  const companyCountry = user?.organization?.country?.trim() || "";
  const countryOptions = [
    { name: "Remote-Global", currency: "USD" },
    ...COUNTRY_OPTIONS.filter(({ name }) => name !== "Remote-Global"),
  ];
  if (companyCountry && !countryOptions.some(({ name }) => name.toLowerCase() === companyCountry.toLowerCase())) {
    countryOptions.push({ name: companyCountry, currency: "" });
    countryOptions.sort((a, b) => a.name.localeCompare(b.name));
  }

  useEffect(() => {
    let active = true;
    Promise.all([myListings(), applications()])
      .then(([listingResponse, nextApplications]) => {
        if (active) {
          setListings(Array.isArray(listingResponse) ? listingResponse : listingResponse.results ?? []);
          setApplicationItems(nextApplications);
          setDashboardError("");
        }
      })
      .catch((err) => {
        if (active) setDashboardError(err.message || "Could not load your listings and applications.");
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const listing = await postListing({
        title: form.title.trim(),
        type: form.type.toLowerCase(),
        mode: form.mode.toLowerCase(),
        country: form.country === "Remote-Global" ? "Remote" : form.country,
        city: form.city.trim(),
        pay: form.pay.trim(),
        payCurrency: form.pay.trim() ? form.payCurrency : "",
        closesAt: form.close || null,
        applicationMethod: form.applicationMethod,
        applyUrl: form.applicationMethod === "external" ? form.link.trim() : "",
        description: form.desc.trim(),
        shareWhatsapp: whatsapp,
      });
      setListings((current) => [listing, ...current]);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Could not submit this listing.");
    } finally {
      setSubmitting(false);
    }
  }

  async function changeApplicationStatus(id, status) {
    setDashboardError("");
    try {
      const updated = await updateApplicationStatus(id, status);
      setApplicationItems((current) => current.map((item) => item.id === id ? updated : item));
    } catch (err) {
      setDashboardError(err.message || "Could not update the application.");
    }
  }

  async function downloadFile(application, kind) {
    setDashboardError("");
    try {
      const file = await downloadApplicationFile(application.id, kind);
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${kind === "cv" ? "cv" : "cover-note"}-${application.id}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDashboardError(err.message || "Could not download the application document.");
    }
  }

  const employerCurrency = currencyForEmployerCountry(user?.organization?.country);
  const freeLeft = Math.max(0, FREE_STARTER_LIMIT - listings.length);
  const [dismissedUpgradePrompt, setDismissedUpgradePrompt] = useState(false);

  if (submitted) {
    return (
      <section className="panel pad">
        <div className="card" style={{ maxWidth: 560, margin: "0 auto" }}>
          <div className="mailmark"><Icon name="check" /></div>
          <h2 style={{ marginTop: 14 }}>Submitted for review</h2>
          <p style={{ marginTop: 6 }}>
            <b>{form.title || "Your listing"}</b> is in the moderation queue. We have emailed a receipt and will email you when it is approved.
          </p>
          {!dismissedUpgradePrompt && (
            <div className="banner banner-info" style={{ marginTop: 16 }}>
              <Icon name="shield" />
              <div>
                <strong>Want more applicants?</strong>
                <p style={{ marginTop: 4 }}>
                  Feature this job for {formatPlanPrice(15000, employerCurrency)} and it stays at the top of its category for 7 days.
                </p>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <Link className="btn btn-primary btn-sm" to="/organization/profile#billing">
                    Feature this job
                  </Link>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    onClick={() => setDismissedUpgradePrompt(true)}
                  >
                    Maybe later
                  </button>
                </div>
              </div>
            </div>
          )}
          <button className="btn btn-ghost" style={{ marginTop: 16 }}
                  onClick={() => { setForm(blankListingForm(user?.organization?.country)); setSubmitted(false); setDismissedUpgradePrompt(false); setError(""); }}>
            Post another
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel pad">
      {!user?.organization?.verified ? (
        <div className="plan-banner">
          <div>
            <strong>We are verifying your company</strong>
            <span>Your listing goes live as soon as your organization is approved.</span>
          </div>
          <Link className="btn btn-ghost btn-sm" to="/organization/profile">View status</Link>
        </div>
      ) : freeLeft > 0 ? (
        <div className="plan-banner">
          <div>
            <strong>You are on the Free plan — {freeLeft} of {FREE_STARTER_LIMIT} free listings left</strong>
            <span>Standard listings are {formatPlanPrice(5000, employerCurrency)} after your starter listings.</span>
          </div>
          <Link className="btn btn-ghost btn-sm" to="/organization/profile#billing">See plans</Link>
        </div>
      ) : (
        <div className="plan-banner">
          <div>
            <strong>You have used your {FREE_STARTER_LIMIT} free listings</strong>
            <span>
              Post more for {formatPlanPrice(5000, employerCurrency)} each, or save with a 5-listing bundle ({formatPlanPrice(20000, employerCurrency)}).
            </span>
          </div>
          <Link className="btn btn-primary btn-sm" to="/organization/profile#billing">View bundles</Link>
        </div>
      )}

      <div className="post">
        <div>
          <h2>Post an opportunity</h2>
          <p className="note">
            Posting as <b>{user ? user.name : "your organization"}</b>{" "}
            {user?.organization?.verified
              ? <span className="verified"><Icon name="shield" small />Verified organization</span>
              : <span className="note">Organization verification pending</span>}
          </p>

          <form className="form" id="post-form" onSubmit={submit}>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="po-type">Type</label>
                <select className="select" id="po-type" name="type" value={form.type} onChange={set}>
                  {TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="po-mode">Work mode</label>
                <select className="select" id="po-mode" name="mode" value={form.mode} onChange={set}>
                  {MODES.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
            </div>

            <Field id="po-title" name="title" label="Title" value={form.title} onChange={set} required />

            <div className="grid-2">
              <div className="field">
                <label htmlFor="po-country">Country</label>
                <select className="select" id="po-country" name="country" value={form.country} onChange={set}>
                  {countryOptions.map(({ name }) => <option key={name}>{name}</option>)}
                </select>
              </div>
              <Field id="po-city" name="city" label="City or region" placeholder="Optional" value={form.city} onChange={set} />
            </div>

            <div className="grid-2">
              <Field id="po-pay" name="pay" label="Salary or stipend amount" placeholder="e.g. 150,000 per month"
                     value={form.pay} onChange={set} hint="Enter the amount; choose its currency separately." />
              <div className="field">
                <label htmlFor="po-pay-currency">Currency</label>
                <select
                  className="select"
                  id="po-pay-currency"
                  name="payCurrency"
                  value={form.payCurrency}
                  onChange={set}
                  required={Boolean(form.pay.trim())}
                >
                  {!form.payCurrency && <option value="">Select a currency</option>}
                  {CURRENCY_OPTIONS.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                </select>
                <small className="note">
                  Defaults to the country’s currency; Remote-Global defaults to USD.
                </small>
              </div>
            </div>
            <Field id="po-close" name="close" type="date" label="Closing date" value={form.close} onChange={set} />

            <div className="field">
              <label htmlFor="po-desc">Description</label>
              <textarea className="textarea" id="po-desc" name="desc" value={form.desc} onChange={set} required />
            </div>

            <div className="field">
              <label htmlFor="po-application-method">How should applicants apply?</label>
              <select
                className="select"
                id="po-application-method"
                name="applicationMethod"
                value={form.applicationMethod}
                onChange={set}
              >
                <option value="external">Use an external link or email</option>
                <option value="in_app">Apply on Dubem</option>
              </select>
            </div>

            {form.applicationMethod === "external" && (
              <Field
                id="po-link"
                name="link"
                label="Application link or email"
                inputMode="url"
                value={form.link}
                onChange={set}
                hint="Use a https:// link or mailto: email. Applicants never pay a fee."
                required
              />
            )}

            {form.applicationMethod === "in_app" && (
              <p className="note">
                Applicants must have a verified Dubem account and will submit a CV. You will receive
                their application by email and can review documents from your dashboard.
              </p>
            )}

            {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit for review"}
              </button>
            </div>
          </form>
        </div>

        <aside className="aside">
          <div className="card">
            <h3>What happens next</h3>
            <ol className="steps">
              <li data-n="1"><b>Submitted</b><span>You get a confirmation email.</span></li>
              <li data-n="2"><b>In review</b><span>We check the listing against our posting rules.</span></li>
              <li data-n="3"><b>Live on Dubem</b><span>The listing appears on the board and in search.</span></li>
              <li data-n="4"><b>Shared to channels</b><span>Posted to the channels you select below.</span></li>
            </ol>
          </div>

          <div className="card">
            <h3>Share to</h3>
            <div className="opts">
              <label>
                <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} />
                <span>WhatsApp channel<small>Posted when the listing is approved.</small></span>
              </label>
              <label>
                <input type="checkbox" disabled />
                <span>Telegram<small>Coming soon.</small></span>
              </label>
            </div>
          </div>

          <div className="banner banner-warn">
            <Icon name="flag" />
            <div>Listings that ask applicants to pay, or request IDs or bank details, are rejected.</div>
          </div>
        </aside>
      </div>

      <section style={{ marginTop: 32 }}>
        <h2>Your listings</h2>
        {dashboardError && <div className="banner banner-bad" role="alert"><div>{dashboardError}</div></div>}
        {dashboardLoading ? <p className="note">Loading your listings...</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Listing</th><th>Status</th><th>Application method</th></tr></thead>
              <tbody>
                {listings.length ? listings.map((listing) => (
                  <tr key={listing.slug}>
                    <td>{listing.title}</td>
                    <td>{listing.status.replace(/_/g, " ")}</td>
                    <td>{listing.applicationMethod === "in_app" ? "Apply on Dubem" : "External"}</td>
                  </tr>
                )) : <tr><td colSpan="3">You have not posted any listings yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={{ marginTop: 32 }}>
        <h2>Applications received</h2>
        <p className="note">Applicants receive an email when you update their application status.</p>
        {!dashboardLoading && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Listing</th><th>Applicant</th><th>Documents</th><th>Status</th></tr>
              </thead>
              <tbody>
                {applicationItems.length ? applicationItems.map((application) => (
                  <tr key={application.id}>
                    <td>{application.listingTitle}</td>
                    <td>{application.applicantName}<div className="s">{application.applicantEmail}</div></td>
                    <td>
                      <div className="acts-cell">
                        {application.hasCv && (
                          <button className="btn btn-ghost btn-sm" type="button" onClick={() => downloadFile(application, "cv")}>
                            Download CV
                          </button>
                        )}
                        {application.hasCoverNoteFile && (
                          <button className="btn btn-ghost btn-sm" type="button" onClick={() => downloadFile(application, "cover-note")}>
                            Cover note file
                          </button>
                        )}
                      </div>
                      {application.coverNote && <div className="s">{application.coverNote}</div>}
                    </td>
                    <td>
                      <select
                        className="select"
                        aria-label={`Application status for ${application.applicantName}`}
                        value={application.status}
                        onChange={(e) => changeApplicationStatus(application.id, e.target.value)}
                      >
                        {APPLICATION_STATUSES.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                )) : <tr><td colSpan="4">No applications received yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}