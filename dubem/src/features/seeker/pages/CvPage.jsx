import { useEffect, useState } from "react";
import {
  deleteProfileCv,
  downloadProfileCv,
  profileCv,
  uploadProfileCv,
} from "../../../api/client.js";

export default function CvPage() {
  const [cv, setCv] = useState(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    profileCv()
      .then((data) => { if (active) setCv(data); })
      .catch((err) => { if (active) setError(err.message || "Could not load your CV."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setMessage("");
    if (!file) {
      setError("Choose a PDF, DOC, or DOCX file first.");
      return;
    }
    setSaving(true);
    try {
      const result = await uploadProfileCv(file);
      setCv(result);
      setFile(null);
      form.reset();
      setMessage("Your CV was uploaded securely.");
    } catch (err) {
      setError(err.message || "Could not upload your CV.");
    } finally {
      setSaving(false);
    }
  }

  async function download() {
    setError("");
    try {
      const blob = await downloadProfileCv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = cv.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message || "Could not download your CV.");
    }
  }

  async function remove() {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await deleteProfileCv();
      setCv({ hasCv: false, filename: "", uploadedAt: null });
      setMessage("Your profile CV was deleted.");
    } catch (err) {
      setError(err.message || "Could not delete your CV.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="cv-heading">
      <h3 id="cv-heading">Profile CV</h3>
      <p className="note">Store a private CV in your seeker profile. Only you can download or replace it. PDF, DOC, and DOCX files up to 5 MB are accepted.</p>
      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {message && <div className="banner banner-ok" role="status">{message}</div>}
      {loading ? <p className="note">Loading your CV...</p> : cv?.hasCv ? (
        <div className="row">
          <div className="grow">
            <b>{cv.filename}</b>
            <span className="note">Uploaded {new Date(cv.uploadedAt).toLocaleDateString()}</span>
          </div>
          <div className="row-tools">
            <button className="btn btn-ghost btn-sm" type="button" onClick={download}>Download</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={remove} disabled={saving}>Delete</button>
          </div>
        </div>
      ) : <p className="note">No profile CV uploaded.</p>}
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="profile-cv">Upload or replace CV</label>
          <input className="input" id="profile-cv" type="file" accept=".pdf,.doc,.docx"
            onChange={(event) => setFile(event.target.files?.[0] || null)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving || loading}>
          {saving ? "Uploading..." : cv?.hasCv ? "Replace CV" : "Upload CV"}
        </button>
      </form>
    </section>
  );
}
