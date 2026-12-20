import { useEffect, useState } from "react";
import { Link } from "../../../navigation/router-compat.jsx";
import { savedJobs, unsaveJob } from "../../../api/client.js";

export default function SavedJobsPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    savedJobs()
      .then((data) => { if (active) setItems(data); })
      .catch((err) => { if (active) setError(err.message || "Could not load saved jobs."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function remove(slug) {
    setError("");
    try {
      await unsaveJob(slug);
      setItems((current) => current.filter((item) => item.slug !== slug));
    } catch (err) {
      setError(err.message || "Could not remove this saved job.");
    }
  }

  return (
    <section aria-labelledby="saved-jobs-heading">
      <div className="sec-head">
        <h3 id="saved-jobs-heading">Saved jobs</h3>
        <span className="note">{items.length} saved</span>
      </div>
      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {loading ? <p className="note">Loading your saved jobs...</p> : (
        <div className="rows">
          {items.map((item) => (
            <div className="row" key={item.slug}>
              <div className="grow">
                <b><Link to={`/jobs/${item.slug}`}>{item.title}</Link></b>
                <span className="note">{item.org} · {[item.city, item.country].filter(Boolean).join(", ")}</span>
                <span className="note">{item.type} · {item.mode}</span>
              </div>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => remove(item.slug)}>Remove</button>
            </div>
          ))}
          {!items.length && <p className="note">You have not saved any jobs yet.</p>}
        </div>
      )}
    </section>
  );
}
