"use client";

import { useState } from "react";
import { Link } from "../navigation/router-compat.jsx";
import Icon from "../components/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  EMPLOYER_BUNDLES,
  EMPLOYER_PLANS,
  SUPPORTED_CURRENCIES,
  currencyForEmployerCountry,
  formatPlanPrice,
} from "../features/organizations/pricing.js";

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

const FAQS = [
  ["Do I pay to see applicants?", "No. Applicants for your listing appear in your dashboard at no extra charge."],
  ["How long does verification take?", "We review organization details before your first listing goes live, and email you as soon as you are approved."],
  ["Can I get a refund?", "If we reject a paid listing in moderation, you are refunded in full. Listings removed for breaking our rules are not refunded."],
  ["Can I save if I hire often?", "Yes. A bundle of 5 listings or 10 listings (valid for 90 days) lowers your per-listing cost."],
];

const WHATSAPP_CHANNEL_URL = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL?.trim();

export default function ForOrgs() {
  const { user, role } = useAuth();
  const canPost = role === "org";
  const detectedCurrency = currencyForEmployerCountry(user?.organization?.country || "Nigeria");
  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const currency = selectedCurrency || detectedCurrency;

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
            <h2 style={{ marginTop: 8 }}>Hire faster with Dubem</h2>
            <p>
              Post your first jobs free. Pay only when you want more reach. Every employer on Dubem is verified, and job seekers never pay.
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
              <li>3 free standard listings in your first 30 days</li>
              <li>Verified organization badge on all approved listings</li>
              <li>In-app CV collection or external apply link</li>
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
            <p className="home-eyebrow">Pricing &amp; listing options</p>
            <h2>Simple, transparent plans</h2>
            <p>Every employer on Dubem is verified. Job seekers never pay.</p>
            <div className="pricing-currency-bar">
              <label htmlFor="pricing-currency">Currency:</label>
              <select
                id="pricing-currency"
                className="select"
                value={currency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="listing-options">
            {EMPLOYER_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`listing-tier${plan.featured ? " is-featured" : ""}`}
              >
                <h3>{plan.name}</h3>
                <div className="tier-price">
                  {formatPlanPrice(plan.priceNgn, currency)}
                  {plan.unit && (
                    <span className="note" style={{ display: "block", fontWeight: 500 }}>
                      {plan.unit}
                    </span>
                  )}
                </div>
                <p className="note" style={{ fontSize: ".9rem" }}>{plan.description}</p>
                {action(false, plan.cta)}
              </div>
            ))}
          </div>

          <div className="bundle-grid">
            {EMPLOYER_BUNDLES.map((bundle) => (
              <div className="card" key={bundle.id}>
                <h3>{bundle.name}</h3>
                <p style={{ fontWeight: 700, fontSize: "1.2rem", marginTop: 6 }}>
                  {bundle.id === "shortlist" ? "From " : ""}
                  {formatPlanPrice(bundle.priceNgn, currency)}
                </p>
                <p className="note" style={{ marginTop: 4 }}>
                  {bundle.validity}
                  {bundle.perListingNgn
                    ? ` (${formatPlanPrice(bundle.perListingNgn, currency)} each)`
                    : ""}
                </p>
                <p className="note" style={{ marginTop: 8 }}>{bundle.bestFor}</p>
              </div>
            ))}
          </div>

          <div className="banner banner-info" style={{ marginTop: 16 }}>
            <Icon name="send" />
            <div>
              Hiring in bulk, or want us to shortlist candidates for you?{" "}
              {WHATSAPP_CHANNEL_URL ? (
                <a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noopener noreferrer">
                  Chat with us on WhatsApp
                </a>
              ) : (
                <Link to="/contact">Contact us for a quote</Link>
              )}
              .
            </div>
          </div>
        </div>

        <div style={{ marginTop: 8 }}>
          <h3>Questions people ask</h3>
          <div className="faq-list">
            {FAQS.map(([q, a]) => (
              <div className="card" key={q}>
                <h4>{q}</h4>
                <p>{a}</p>
              </div>
            ))}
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
            <p>Create your employer account and post your first 3 jobs free.</p>
          </div>
          {action(true, "Start free")}
        </div>
      </div>
    </section>
  );
}
