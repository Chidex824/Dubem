import { useEffect, useState } from "react";
import Field from "../../../components/Field.jsx";
import { myOrg, updateMyOrg } from "../../../api/client.js";

const empty = { name: "", website: "", description: "", logo_url: "" };

export default function OrganizationProfile() {
  const [form, setForm] = useState(empty);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    myOrg()
      .then((data) => {
        if (active) {
          setForm({ name: data.name || "", website: data.website || "", description: data.description || "", logo_url: data.logo_url || "" });
          setVerified(data.verified);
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
      setForm({ name: updated.name, website: updated.website, description: updated.description, logo_url: updated.logo_url });
      setVerified(updated.verified);
      setMessage("Organization profile updated.");
    } catch (err) {
      setError(err.message || "Could not update organization profile.");
    } finally {
      setSaving(false);
    }
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <section aria-labelledby="org-profile-heading">
      <h2 id="org-profile-heading">Organization profile</h2>
      <p className="note">{verified ? "Your organization is verified." : "Verification is pending. You can update your profile while it is reviewed."}</p>
      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {message && <div className="banner banner-ok" role="status">{message}</div>}
      {loading ? <p className="note">Loading profile...</p> : (
        <form className="form" onSubmit={submit}>
          <Field id="org-name" label="Organization name" value={form.name} onChange={set("name")} required />
          <Field id="org-website" type="url" label="Website" value={form.website} onChange={set("website")} />
          <Field id="org-logo" type="url" label="Logo URL" value={form.logo_url} onChange={set("logo_url")} />
          <div className="field">
            <label htmlFor="org-description">About your organization</label>
            <textarea className="textarea" id="org-description" value={form.description} onChange={set("description")} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save profile"}
          </button>
        </form>
      )}
    </section>
  );
}
