import { useEffect, useState } from "react";
import { Link } from "../../../navigation/router-compat.jsx";
import { applications } from "../../../api/client.js";

export default function ApplicationsPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    applications()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load your applications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <section aria-labelledby="applications-heading">
      <div className="sec-head">
        <h3 id="applications-heading">My applications</h3>
        <span className="note">{items.length} submitted</span>
      </div>
      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {loading ? <p className="note">Loading your applications...</p> : (
        <div className="rows">
          {items.length ? items.map((item) => (
            <div className="row" key={item.id}>
              <div className="grow">
                <b><Link to={`/jobs/${item.listingSlug}`}>{item.listingTitle}</Link></b>
                <span className="note">{item.organizationName}</span>
                <span className="note">Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
              </div>
              <span className={`pill pill-${item.status === "rejected" ? "warn" : item.status === "hired" || item.status === "shortlisted" ? "ok" : "info"}`}>
                {item.status.replace(/_/g, " ")}
              </span>
            </div>
          )) : <p className="note">You have not applied to any in-app listings yet.</p>}
        </div>
      )}
    </section>
  );
}
