import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "../../../navigation/router-compat.jsx";
import Field from "../../../components/Field.jsx";
import GoogleSignInButton from "../../../components/GoogleSignInButton.jsx";
import { googleLogin, login as loginRequest } from "../../../api/client.js";
import { useAuth } from "../../../auth/AuthContext.jsx";

const HOME_FOR = { seeker: "/account/applications", org: "/organization/listings", admin: "/admin" };

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get("next");
  const from = (() => {
    if (!nextPath?.startsWith("/")) return null;
    const url = new URL(nextPath, "https://dubem.invalid");
    if (url.origin !== "https://dubem.invalid") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  })();

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const result = await loginRequest(form.email.trim(), form.password);
      signIn(result.user, result.token);
      const target = from || HOME_FOR[result.user?.role] || "/";
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || "Could not sign you in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function signInWithGoogle(credential) {
    setError("");
    setSubmitting(true);
    try {
      const result = await googleLogin(credential);
      signIn(result.user, result.token);
      const target = from || HOME_FOR[result.user?.role] || "/";
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || "Could not sign you in with Google.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel pad auth-page">
      <div className="auth-card">
        <div className="auth-content">
          <h2>Sign in</h2>
          <p className="note">Welcome back. Sign in to see your alerts, saved jobs and listings.</p>

          <form className="form" onSubmit={submit}>
            <Field id="li-mail" name="email" type="email" label="Email" autoComplete="email"
                   value={form.email} onChange={set} required />
            <Field id="li-pw" name="password" type="password" label="Password" autoComplete="current-password"
                   value={form.password} onChange={set} required />

            {error && <div className="banner banner-bad"><div>{error}</div></div>}

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign in"}
            </button>
            <div className="form" aria-label="Google sign-in">
              <p className="note">Or sign in with Google</p>
              <GoogleSignInButton
                onCredential={signInWithGoogle}
                onError={setError}
              />
            </div>
            <p className="note"><Link to="/forgot-password">Forgot your password?</Link></p>
            <p className="note">New to Dubem? <Link to="/signup">Create an account</Link></p>
          </form>
        </div>
        <div className="auth-visual">
          <img src="/img/home-hero.avif" alt="A job seeker searching for opportunities online on a laptop" />
        </div>
      </div>
    </section>
  );
}