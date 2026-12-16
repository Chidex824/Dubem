import { Link, useSearchParams } from "react-router-dom";
import Icon from "../../../components/Icon.jsx";
import EmailVerificationNotice from "../../../components/EmailVerificationNotice.jsx";
import { useAuth } from "../../../auth/AuthContext.jsx";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const status = params.get("status");               // ?status=verified or ?status=expired
  const continueTo = user?.role === "org" ? "/organization/listings" : user?.role === "seeker" ? "/account/applications" : "/login";

  return (
    <section className="panel pad">
      <div className="two">
        <div className="card">
          <div className="mailmark"><Icon name="mail" /></div>
          <h2 style={{ marginTop: 14 }}>{status === "verified" ? "Email verified" : status === "expired" ? "Verification link expired" : "Check your email"}</h2>
          <p style={{ marginTop: 6 }}>
            {status === "verified" && <>Your email is verified. You can now apply, save jobs, create alerts, or post opportunities.</>}
            {status === "expired" && <>This link has expired. Request a new verification email to continue.</>}
            {!status && <>A verification link was sent to your email. It expires in 48 hours. You can sign in while you wait.</>}
          </p>

          <div className="states">
            {status === "verified" && (
              <div className="banner banner-ok"><Icon name="check" />
                <div><b>Email verified.</b> You can now save jobs and create alerts.</div></div>
            )}
            {status === "expired" && (
              <div className="banner banner-bad"><Icon name="clock" />
                <div><b>This link has expired.</b> Request a new verification email to continue.</div></div>
            )}
          </div>

          {status !== "verified" && <div style={{ marginTop: 14 }}><EmailVerificationNotice /></div>}
          {status !== "verified" && (
            <p className="note" style={{ marginTop: 12 }}>
              Email verification is still required before you can apply, save jobs, create alerts, or post.
            </p>
          )}
          <Link className="btn btn-primary" style={{ marginTop: 14 }} to={continueTo}>
            {user ? "Continue to Dubem" : "Sign in"}
          </Link>
        </div>
      </div>
    </section>
  );
}

