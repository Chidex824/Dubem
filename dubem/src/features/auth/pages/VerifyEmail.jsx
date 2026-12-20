import { useEffect, useState } from "react";
import { Link, useSearchParams } from "../../../navigation/router-compat.jsx";
import Icon from "../../../components/Icon.jsx";
import { useAuth } from "../../../auth/AuthContext.jsx";
import { resendVerification } from "../../../api/client.js";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const status = params.get("status");
  const role = user?.role || params.get("role") || "seeker";
  const isOrg = role === "org";
  const kind = params.get("kind") || (isOrg ? "company" : "account");
  const companyEmailVerified = Boolean(user?.organization?.companyEmailVerified);
  const verified = isOrg ? companyEmailVerified : Boolean(user?.emailVerified);
  const recipient = isOrg ? user?.organization?.companyEmail : user?.email;
  const userId = user?.id;
  const continueTo = isOrg ? "/organization/listings" : role === "seeker" ? "/account/applications" : "/login";

  useEffect(() => {
    if (status === "verified" && userId) {
      refreshUser().catch((err) => setError(err.message || "Your verification succeeded, but your account status could not be refreshed."));
    }
  }, [status, userId, refreshUser]);

  async function resend() {
    if (!user) return;
    setSending(true);
    setMessage("");
    setError("");
    try {
      const response = await resendVerification(user.email);
      setMessage(response.detail);
    } catch (err) {
      setError(err.message || "Could not resend the verification email.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="panel pad">
      <div className="two">
        <div className="card">
          <div className="mailmark"><Icon name="mail" /></div>
          <h2 style={{ marginTop: 14 }}>
            {status === "verified"
              ? kind === "company" ? "Company email verified" : "Email verified"
              : status === "expired" ? "Verification link expired"
                : isOrg ? "Verify your organization email" : "Verify your email"}
          </h2>
          <p style={{ marginTop: 6 }}>
            {status === "verified" && kind === "company" && <>Your organization email is verified. You can now submit opportunities for review.</>}
            {status === "verified" && kind === "account" && isOrg && <>Your account email was verified. Your organization email still needs to be verified before posting.</>}
            {status === "verified" && !isOrg && <>Your email is verified. You can now apply, save jobs, and create alerts.</>}
            {status === "expired" && isOrg && <>The company email verification link expired. Request a new link for {recipient || "your company email"}.</>}
            {status === "expired" && !isOrg && <>Your email verification link expired. Request a new link for {recipient || "your account email"}.</>}
            {status !== "verified" && status !== "expired" && isOrg && <>We sent a verification link to {recipient || "your company email"}. It expires in 48 hours. Your account email is not used for company verification.</>}
            {status !== "verified" && status !== "expired" && !isOrg && <>We sent a verification link to {recipient || "your email"}. It expires in 48 hours. Verify it to apply, save jobs, and create alerts.</>}
          </p>

          <div className="states">
            {status === "verified" && (kind === "company" || !isOrg) && (
              <div className="banner banner-ok"><Icon name="check" />
                <div><b>{kind === "company" ? "Company email verified." : "Email verified."}</b></div></div>
            )}
            {status === "expired" && (
              <div className="banner banner-bad"><Icon name="clock" />
                <div><b>This link has expired.</b> Request a new verification email to continue.</div></div>
            )}
          </div>

          {error && <div className="banner banner-bad" role="alert" style={{ marginTop: 14 }}>{error}</div>}
          {message && <div className="banner banner-info" role="status" style={{ marginTop: 14 }}>{message}</div>}
          {user && !verified && (
            <button className="btn btn-ghost" style={{ marginTop: 14 }} type="button" onClick={resend} disabled={sending}>
              {sending ? "Sending..." : "Resend verification email"}
            </button>
          )}
          <Link className="btn btn-primary" style={{ marginTop: 14 }} to={continueTo}>
            {user ? "Continue to Dubem" : "Sign in"}
          </Link>
        </div>
      </div>
    </section>
  );
}

