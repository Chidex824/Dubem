import { useState } from "react";
import { Link } from "../../../navigation/router-compat.jsx";
import Field from "../../../components/Field.jsx";
import { requestPasswordReset } from "../../../api/client.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err.message || "Could not request a password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel pad">
      <div className="card" style={{ maxWidth: 440, marginInline: "auto" }}>
        <h2>Reset your password</h2>
        <p className="note">Enter your account email and we’ll send a reset link if it exists.</p>

        {sent ? (
          <>
            <div className="banner banner-info" role="status" style={{ marginTop: 16 }}>
              If that email has an account, a password reset link is on its way. The link expires in 2 hours.
            </div>
            <p className="note" style={{ marginTop: 16 }}><Link to="/login">Return to sign in</Link></p>
          </>
        ) : (
          <form className="form" onSubmit={submit}>
            <Field
              id="forgot-email"
              name="email"
              type="email"
              label="Email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? "Sending..." : "Send reset link"}
            </button>
            <p className="note">Remembered your password? <Link to="/login">Sign in</Link></p>
          </form>
        )}
      </div>
    </section>
  );
}