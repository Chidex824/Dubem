import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Field from "../components/Field.jsx";
import { resetPassword } from "../api/client.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("This reset link is missing its token. Request a new one.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token, form.password);
      setComplete(true);
    } catch (err) {
      setError(err.message || "This reset link may be invalid or expired. Request a new one.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel pad">
      <div className="card" style={{ maxWidth: 440, marginInline: "auto" }}>
        <h2>Choose a new password</h2>
        {complete ? (
          <>
            <div className="banner banner-ok" role="status" style={{ marginTop: 16 }}>
              Your password has been updated. Sign in with your new password.
            </div>
            <p className="note" style={{ marginTop: 16 }}><Link to="/login">Go to sign in</Link></p>
          </>
        ) : (
          <>
            <p className="note">Choose a password with at least 10 characters.</p>
            <form className="form" onSubmit={submit}>
              <Field
                id="reset-password"
                name="password"
                type="password"
                label="New password"
                autoComplete="new-password"
                minLength={10}
                value={form.password}
                onChange={update}
                required
              />
              <Field
                id="reset-confirm-password"
                name="confirmPassword"
                type="password"
                label="Confirm new password"
                autoComplete="new-password"
                minLength={10}
                value={form.confirmPassword}
                onChange={update}
                required
              />

              {error && (
                <div className="banner banner-bad" role="alert">
                  <div>{error} {error.includes("expired") || error.includes("missing") ? <Link to="/forgot-password">Request a new link</Link> : null}</div>
                </div>
              )}

              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Updating password..." : "Update password"}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
