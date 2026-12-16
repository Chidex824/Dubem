import { useState } from "react";
import Field from "../../../components/Field.jsx";
import { updateMe } from "../../../api/client.js";
import { useAuth } from "../../../auth/AuthContext.jsx";

export default function ProfilePage() {
  const { user, token, signIn } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const updated = await updateMe({ name: name.trim() });
      signIn(updated, token);
      setMessage("Profile updated.");
    } catch (err) {
      setError(err.message || "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="profile-heading">
      <h3 id="profile-heading">Your profile</h3>
      <form className="form" onSubmit={submit}>
        <Field id="profile-name" name="name" label="Full name" autoComplete="name"
          value={name} onChange={(event) => setName(event.target.value)} required />
        <Field id="profile-email" name="email" type="email" label="Email"
          value={user?.email || ""} readOnly hint="Email address is managed by your account and cannot be changed here." />
        {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
        {message && <div className="banner banner-ok" role="status">{message}</div>}
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </section>
  );
}
