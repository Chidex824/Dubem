import { Link } from "../../../navigation/router-compat.jsx";
import Icon from "../../../components/Icon.jsx";

export default function JobCard({ job, saved = false, onToggleSave, saveError = "", variant = "list" }) {
  const jobType = job.typeLabel || "Role";
  const jobMode = job.modeLabel || (typeof job.mode === "string" ? job.mode[0].toUpperCase() + job.mode.slice(1) : "");
  const extras = Array.isArray(job.extra) ? job.extra : [];

  if (variant === "grid") {
    return (
      <article className="job-grid-card">
        <div className="job-grid-top">
          <div className="logo-tile" aria-hidden="true">{job.initials}</div>
          <div>
            <h4><Link to={`/jobs/${job.slug}`}>{job.title}</Link></h4>
            <div className="job-org">
              <span>{job.org}</span>
              <span className="verified"><Icon name="shield" small />Verified</span>
            </div>
          </div>
          <button
            className="save"
            type="button"
            aria-label={saved ? "Remove saved job" : "Save job"}
            aria-pressed={saved}
            onClick={() => onToggleSave?.(job.slug)}
          >
            <Icon name="bookmark" />
          </button>
        </div>

        <div className="job-grid-meta">
          <span>{job.location}</span>
          {job.employmentType && <span>{job.employmentType}</span>}
          <span>{job.when || "Recently"}</span>
        </div>

        <div className="job-chips">
          <span className="chip chip-solid">{jobType}</span>
          {jobMode && <span className="chip">{jobMode}</span>}
          {extras.map((e) => <span className="chip" key={e}>{e}</span>)}
        </div>

        {saveError && <span className="note" role="status">{saveError}</span>}

        <div className="job-grid-footer">
          <span className="pay">{job.pay || "Competitive"}</span>
          <Link className="btn btn-primary btn-sm" to={`/jobs/${job.slug}`}>Apply now</Link>
        </div>
      </article>
    );
  }

  return (
    <article className="job">
      <div className="logo-tile" aria-hidden="true">{job.initials}</div>
      <div>
        <h4><Link to={`/jobs/${job.slug}`}>{job.title}</Link></h4>
        <div className="job-org">
          {job.org}{" "}
          <span className="verified"><Icon name="shield" small />Verified</span>
        </div>
        <div className="job-chips">
          <span className="chip chip-solid">{jobType}</span>
          <span className="chip"><Icon name="pin" small />{job.location}</span>
          {jobMode && <span className="chip">{jobMode}</span>}
          {extras.map((e) => <span className="chip" key={e}>{e}</span>)}
        </div>
      </div>
      <div className="job-side">
        <span className="pay">{job.pay}</span>
        <span className="when">{job.when || "Recently"}</span>
        <div className="job-card-actions">
          <Link className="btn btn-primary btn-sm" to={`/jobs/${job.slug}`}>Apply now</Link>
          <button className="save" type="button" aria-label={saved ? "Remove saved job" : "Save job"}
            aria-pressed={saved} onClick={() => onToggleSave?.(job.slug)}>
            <Icon name="bookmark" />
          </button>
        </div>
        {saveError && <span className="note" role="status">{saveError}</span>}
      </div>
    </article>
  );
}
