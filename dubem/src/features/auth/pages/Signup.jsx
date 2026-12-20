import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Field from "../../../components/Field.jsx";
import { signup as signupRequest } from "../../../api/client.js";
import { useAuth } from "../../../auth/AuthContext.jsx";

export default function Signup() {
  const [params] = useSearchParams();
  const status = params.get("status");
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [hiring, setHiring] = useState(params.get("role") === "hire");
  const [form, setForm] = useState({
    name: "", site: "", email: "", companyEmail: "", country: "", stateProvince: "",
    city: "", address: "", password: "", agree: false,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === "checkbox" ? checked : value });
  };

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        terms: form.agree,
        hiring,
      };

      if (hiring) {
        payload.organization = form.name.trim();
        payload.website = form.site.trim();
        payload.company_email = form.companyEmail.trim();
        payload.country = form.country.trim();
        payload.state_province = form.stateProvince.trim();
        payload.city = form.city.trim();
        payload.address = form.address.trim();
      }

      const result = await signupRequest(payload);
      signIn(result.user, result.token);
      navigate(result.user.role === "org" ? "/organization/listings" : "/account/applications", { replace: true });
    } catch (err) {
      setError(err.message || "Could not create your account.");
    } finally {
      setSubmitting(false);
    }
  }

  const passwordChecks = [
    { label: "At least 10 characters", valid: form.password.length >= 10 },
    { label: "Includes letters and numbers", valid: /[a-z]/i.test(form.password) && /\d/.test(form.password) },
    { label: "Not only numbers", valid: form.password.length > 0 && !/^\d+$/.test(form.password) },
  ];
  const passwordStrength = passwordChecks.filter((check) => check.valid).length;

  return (
    <section className="panel pad auth-page">
      <div className="auth-card">
        <div className="auth-content">
          <h2>Create your account</h2>
          <p className="note">One account for saved jobs and alerts, or to post opportunities for your organization.</p>

          {status === "verified" && (
            <div className="banner banner-ok"><div><b>Email verified.</b> You can now sign in and continue.</div></div>
          )}

          <form className="form" onSubmit={submit}>
            <div className="role" role="group" aria-label="Account type">
              <button type="button" aria-pressed={!hiring} onClick={() => setHiring(false)}>I am looking</button>
              <button type="button" aria-pressed={hiring} onClick={() => setHiring(true)}>I am hiring</button>
            </div>

            <Field id="su-name" name="name" label={hiring ? "Organization name" : "Full name"}
                   value={form.name} onChange={set} autoComplete={hiring ? "organization" : "name"} required />

            {hiring && (
              <Field id="su-site" name="site" label="Organization website" placeholder="https://yourorganization.org"
                     inputMode="url" value={form.site} onChange={set}
                     hint="We check the website before your first listing goes live." />
            )}

            <Field id="su-mail" name="email" type="email" label="Account email"
                   value={form.email} onChange={set} autoComplete="email" required />
            {hiring && (
              <>
                <Field id="su-company-email" name="companyEmail" type="email" label="Company email"
                       value={form.companyEmail} onChange={set} autoComplete="organization" required />
                <p className="note">Use an email address associated with your organization.</p>
                <div className="signup-location-grid">
                  <Field id="su-country" name="country" label="Country"
                         value={form.country} onChange={set} autoComplete="country-name" required />
                  <Field id="su-state-province" name="stateProvince" label="State / province / region"
                         value={form.stateProvince} onChange={set} autoComplete="address-level1" required />
                  <Field id="su-city" name="city" label="City"
                         value={form.city} onChange={set} autoComplete="address-level2" required />
                </div>
                <div className="field">
                  <label htmlFor="su-address">Street address</label>
                  <textarea className="textarea" id="su-address" name="address" autoComplete="street-address"
                            value={form.address} onChange={set} required />
                </div>
              </>
            )}
            <Field id="su-pw" name="password" type="password" label="Password"
                   value={form.password} onChange={set} autoComplete="new-password" minLength={10}
                   aria-describedby="su-password-checks" required />
            <div className="password-checker" id="su-password-checks" aria-live="polite">
              <span className="note">
                Password strength: {form.password.length === 0 ? "Not entered" : ["Needs work", "Fair", "Good", "Strong"][passwordStrength]}
              </span>
              {passwordChecks.map(({ label, valid }) => (
                <span className={valid ? "password-check valid" : "password-check"} key={label}>
                  <span aria-hidden="true">{valid ? "✓" : "○"}</span>{label}
                </span>
              ))}
              <span className="note">Avoid common passwords and personal details.</span>
            </div>

            <label className="check">
              <input type="checkbox" name="agree" checked={form.agree} onChange={set} required />
              I agree to the Terms and the Privacy Policy.
            </label>

            {error && <div className="banner banner-bad"><div>{error}</div></div>}

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? "Creating account..." : "Create account"}
            </button>
            <p className="note">Already registered? <Link to="/login">Sign in</Link></p>
          </form>
        </div>
        <div className="auth-visual">
          <img src="/img/home-hero.avif" alt="A job seeker searching for opportunities online on a laptop" />
        </div>
      </div>
    </section>
  );
}