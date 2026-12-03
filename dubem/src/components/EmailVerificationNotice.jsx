import { useState } from "react";
import Icon from "./Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { resendVerification } from "../api/client.js";

export default function EmailVerificationNotice() {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (!user || user.emailVerified) return null;

  async function resend() {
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
    <div className="banner banner-warn">
      <Icon name="mail" />
      <div>
        <b>Verify your email</b>
        <p>You can sign in now. Verify your email before applying, saving jobs, creating alerts, or posting.</p>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
        <button className="btn btn-ghost btn-sm" type="button" onClick={resend} disabled={sending}>
          {sending ? "Sending..." : "Resend verification email"}
        </button>
      </div>
    </div>
  );
}
