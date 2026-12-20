import { useState } from "react";
import { Link, useSearchParams } from "../../../navigation/router-compat.jsx";
import Field from "../../../components/Field.jsx";
import { resetPassword } from "../../../api/client.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setComplete(true);
    } catch (err) {
      setError(err.message || "This reset link is invalid or has expired.");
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
            <div className="banner banner-ok" role="status">
              Your password has been updated. Sign in with your new password.
            </div>
            <p className="note" style={{ marginTop: 16 }}><Link to="/login">Sign in</Link></p>
          </>
        ) : !token ? (
          <>
            <div className="banner banner-bad" role="alert">
              This password reset link is missing its token. Request a new link to continue.
            </div>
            <p className="note" style={{ marginTop: 16 }}><Link to="/forgot-password">Request another link</Link></p>
          </>
        ) : (
          <>
            <p className="note">Choose a new password for your account.</p>
            <form className="form" onSubmit={submit}>
              <Field
                id="reset-password"
                name="password"
                type="password"
                label="New password"
                autoComplete="new-password"
                minLength={10}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                hint="Use at least 10 characters."
                required
              />
              <Field
                id="reset-password-confirm"
                name="confirmation"
                type="password"
                label="Confirm new password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
              />
              {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Updating..." : "Update password"}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}