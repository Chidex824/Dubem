import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getJob } from "../../../api/Jobs.js";
import { applyToJob, track } from "../../../api/client.js";
import { useAuth } from "../../../auth/AuthContext.jsx";

export default function JobDetail() {
  const { slug } = useParams();
  const location = useLocation();
  const { role, user } = useAuth();
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [applicationOpen, setApplicationOpen] = useState(false);
  const [applicationSent, setApplicationSent] = useState(false);
  const [applicationError, setApplicationError] = useState("");
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let active = true;
    getJob(slug)
      .then((data) => {
        if (active) setJob(data);
      })
      .catch(() => {
        if (active) setError("This listing could not be loaded right now.");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function submitApplication(e) {
    e.preventDefault();
    setApplicationError("");
    setApplying(true);
    const form = e.currentTarget;
    const formData = new FormData();
    formData.append("cv_file", form.elements.cv_file.files[0]);
    formData.append("cover_note", form.elements.cover_note.value.trim());
    const coverNoteFile = form.elements.cover_note_file.files[0];
    if (coverNoteFile) formData.append("cover_note_file", coverNoteFile);
    try {
      await applyToJob(job.slug, formData);
      setApplicationSent(true);
      setApplicationOpen(false);
    } catch (err) {
      setApplicationError(err.message || "Could not submit your application.");
    } finally {
      setApplying(false);
    }
  }

  if (error) {
    return (
      <section className="panel pad">
        <div className="card" style={{ maxWidth: 720, marginInline: "auto" }}>
          <h2>Listing unavailable</h2>
          <p>{error}</p>
          <Link className="btn btn-ghost" to="/opportunities">Back to listings</Link>
        </div>
      </section>
    );
  }

  if (!job) {
    return (
      <section className="panel pad">
        <div className="card" style={{ maxWidth: 720, marginInline: "auto" }}>
          <h2>Loading opportunity…</h2>
        </div>
      </section>
    );
  }

  return (
    <section className="panel pad">
      <div className="card" style={{ maxWidth: 900, marginInline: "auto" }}>
        <div className="sec-head">
          <div>
            <p className="eyebrow">{job.typeLabel} · {job.modeLabel}</p>
            <h2>{job.title}</h2>
            <p className="note">{job.org} · {job.location}</p>
          </div>
          {job.applicationMethod === "in_app" ? (
            role === "seeker" ? (
              user?.emailVerified ? (
                applicationSent ? <span className="pill pill-ok">Application submitted</span> : (
                  <button className="btn btn-primary" type="button" onClick={() => setApplicationOpen((open) => !open)}>
                    Apply on Dubem
                  </button>
                )
              ) : <span className="note">Verify your email before applying.</span>
            ) : role === "guest" ? (
              <Link className="btn btn-primary" to="/login" state={{ from: location }}>Sign in to apply</Link>
            ) : null
          ) : (
            <a
              className="btn btn-primary"
              href={job.applyUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => track(job.slug, "apply_click", "direct")}
            >
              Apply now
            </a>
          )}
        </div>

        {applicationOpen && job.applicationMethod === "in_app" && (
          <form className="form" onSubmit={submitApplication} style={{ marginTop: 24 }}>
            <h3>Apply for this opportunity</h3>
            <p className="note">Applying as {user.name} ({user.email}). Your CV is shared only with the organization.</p>
            <div className="field">
              <label htmlFor="application-cv">CV (PDF, DOC, or DOCX; max 5 MB)</label>
              <input
                className="input"
                id="application-cv"
                name="cv_file"
                type="file"
                accept=".pdf,.doc,.docx"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="application-note">Cover note (optional)</label>
              <textarea className="textarea" id="application-note" name="cover_note" maxLength={5000} />
            </div>
            <div className="field">
              <label htmlFor="application-note-file">Cover note document (optional; max 5 MB)</label>
              <input
                className="input"
                id="application-note-file"
                name="cover_note_file"
                type="file"
                accept=".pdf,.doc,.docx"
              />
            </div>
            {applicationError && <div className="banner banner-bad" role="alert"><div>{applicationError}</div></div>}
            <button className="btn btn-primary" type="submit" disabled={applying}>
              {applying ? "Sending application..." : "Submit application"}
            </button>
          </form>
        )}

        <div className="job-detail-grid">
          <div>
            <h3>About this role</h3>
            <p>{job.summary || job.about || "This opportunity is ready to be explored."}</p>

            {job.responsibilities?.length > 0 && (
              <>
                <h3>Responsibilities</h3>
                <ul>
                  {job.responsibilities.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </>
            )}

            {job.requirements?.length > 0 && (
              <>
                <h3>Requirements</h3>
                <ul>
                  {job.requirements.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </>
            )}
          </div>

          <aside className="meta-box">
            <div><strong>Location:</strong> {job.location}</div>
            <div><strong>Pay:</strong> {job.pay || "Not stated"}</div>
            <div><strong>Closing:</strong> {job.closesAt ? new Date(job.closesAt).toLocaleDateString() : "Not stated"}</div>
            <div><strong>Posted:</strong> {job.when || "Recently"}</div>
          </aside>
        </div>

        <div className="actions" style={{ marginTop: 24 }}>
          <Link className="btn btn-ghost" to="/opportunities">Back to listings</Link>
        </div>
      </div>
    </section>
  );
}