import { useEffect, useState } from "react";
import Field from "../../../components/Field.jsx";
import { myListings, myOrg, updateMyOrg } from "../../../api/client.js";
import { Link } from "../../../navigation/router-compat.jsx";
import {
  EMPLOYER_BUNDLES,
  EMPLOYER_PLANS,
  FREE_STARTER_LIMIT,
  SUPPORTED_CURRENCIES,
  currencyForEmployerCountry,
  formatPlanPrice,
} from "../pricing.js";

const empty = { name: "", website: "", country: "", description: "", logo_url: "" };

export default function OrganizationProfile() {
  const [form, setForm] = useState(empty);
  const [verified, setVerified] = useState(false);
  const [listingsCount, setListingsCount] = useState(0);
  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [selectedPlanMessage, setSelectedPlanMessage] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([myOrg(), myListings().catch(() => [])])
      .then(([data, listingRes]) => {
        if (active) {
          setForm({
            name: data.name || "",
            website: data.website || "",
            country: data.country || "",
            description: data.description || "",
            logo_url: data.logo_url || "",
          });
          setVerified(data.verified);
          const list = Array.isArray(listingRes) ? listingRes : listingRes?.results ?? [];
          setListingsCount(list.length);
        }
      })
      .catch((err) => { if (active) setError(err.message || "Could not load organization profile."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const updated = await updateMyOrg(form);
      setForm({
        name: updated.name || "",
        website: updated.website || "",
        country: updated.country || "",
        description: updated.description || "",
        logo_url: updated.logo_url || "",
      });
      setVerified(updated.verified);
      setMessage("Organization profile updated.");
    } catch (err) {
      setError(err.message || "Could not update organization profile.");
    } finally {
      setSaving(false);
    }
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const detectedCurrency = currencyForEmployerCountry(form.country);
  const currency = selectedCurrency || detectedCurrency;
  const freeLeft = Math.max(0, FREE_STARTER_LIMIT - listingsCount);

  return (
    <section className="profile-stack" aria-labelledby="org-profile-heading">
      <div>
        <h2 id="org-profile-heading">Organization profile</h2>
        <p className="note">
          {verified
            ? "Your organization is verified."
            : "Verification is pending. You can update your profile while it is reviewed."}
        </p>
      </div>

      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {message && <div className="banner banner-ok" role="status">{message}</div>}

      {loading ? <p className="note">Loading profile...</p> : (
        <>
          <div className="card">
            <form className="form" style={{ marginTop: 0 }} onSubmit={submit}>
              <div className="grid-2">
                <Field id="org-name" label="Organization name" value={form.name} onChange={set("name")} required />
                <Field
                  id="org-country"
                  label="Country"
                  placeholder="e.g. Nigeria, Ghana, United Kingdom"
                  hint="Billing currency defaults to your organization's country."
                  value={form.country}
                  onChange={set("country")}
                />
              </div>
              <div className="grid-2">
                <Field id="org-website" type="url" label="Website" value={form.website} onChange={set("website")} />
                <Field id="org-logo" type="url" label="Logo URL" value={form.logo_url} onChange={set("logo_url")} />
              </div>
              <div className="field">
                <label htmlFor="org-description">About your organization</label>
                <textarea className="textarea" id="org-description" value={form.description} onChange={set("description")} />
              </div>
              <div>
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save profile"}
                </button>
              </div>
            </form>
          </div>

          <div className="card" id="billing">
            <div className="sec-head">
              <div>
                <h3>Plan &amp; billing</h3>
                <p className="note">
                  Current plan: <b>Free starter</b> ({freeLeft} of {FREE_STARTER_LIMIT} free listings remaining)
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <label htmlFor="org-billing-currency" className="note">Currency:</label>
                <select
                  id="org-billing-currency"
                  className="select"
                  style={{ width: "auto", padding: "6px 10px" }}
                  value={currency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedPlanMessage && (
              <div className="banner banner-info" role="status" style={{ marginBottom: 12 }}>
                <div>
                  {selectedPlanMessage}{" "}
                  <Link to="/contact">Contact billing</Link> to activate an invoice or bundle for your organization.
                </div>
              </div>
            )}

            <div className="listing-options" style={{ marginTop: 12 }}>
              {EMPLOYER_PLANS.map((plan) => (
                <div key={plan.id} className={`listing-tier${plan.featured ? " is-featured" : ""}`}>
                  <h3>{plan.name}</h3>
                  <div className="tier-price">
                    {formatPlanPrice(plan.priceNgn, currency)}
                    {plan.unit && (
                      <span className="note" style={{ display: "block", fontWeight: 500 }}>
                        {plan.unit}
                      </span>
                    )}
                  </div>
                  <p className="note" style={{ fontSize: ".86rem" }}>{plan.description}</p>
                  {plan.id === "free" ? (
                    <span className="pill pill-ok">Active</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setSelectedPlanMessage(
                          `Selected ${plan.name} (${formatPlanPrice(plan.priceNgn, currency)} ${plan.unit}).`,
                        )
                      }
                    >
                      {plan.cta}
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="bundle-grid" style={{ marginTop: 16 }}>
              {EMPLOYER_BUNDLES.map((bundle) => (
                <div className="card" key={bundle.id}>
                  <h4>{bundle.name}</h4>
                  <p style={{ fontWeight: 700, marginTop: 4 }}>
                    {bundle.id === "shortlist" ? "From " : ""}
                    {formatPlanPrice(bundle.priceNgn, currency)}
                  </p>
                  <p className="note" style={{ marginTop: 4 }}>{bundle.validity}</p>
                  <p className="note" style={{ marginTop: 6 }}>{bundle.bestFor}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
