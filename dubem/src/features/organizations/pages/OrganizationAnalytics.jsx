import { useEffect, useState } from "react";
import { myStats } from "../../../api/client.js";

export default function OrganizationAnalytics() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    myStats(30)
      .then((data) => { if (active) setStats(data); })
      .catch((err) => { if (active) setError(err.message || "Could not load organization analytics."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const listings = stats?.listings || [];
  const views = listings.reduce((sum, item) => sum + item.views, 0);
  const applyClicks = listings.reduce((sum, item) => sum + item.applyClicks, 0);

  return (
    <section aria-labelledby="org-analytics-heading">
      <h2 id="org-analytics-heading">Organization analytics</h2>
      <p className="note">Performance for your listings over the last 30 days.</p>
      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {loading ? <p className="note">Loading analytics...</p> : (
        <>
          <div className="tiles">
            <div className="tile"><span className="note">Listing views</span><strong>{views}</strong></div>
            <div className="tile"><span className="note">Apply clicks</span><strong>{applyClicks}</strong></div>
            <div className="tile"><span className="note">Listings tracked</span><strong>{listings.length}</strong></div>
          </div>
          <section style={{ marginTop: 24 }}>
            <h3>Your listings</h3>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Listing</th><th>Views</th><th>Apply clicks</th></tr></thead>
                <tbody>
                  {listings.length ? listings.map((item) => (
                    <tr key={item.slug}>
                      <td>{item.title}</td>
                      <td>{item.views}</td>
                      <td>{item.applyClicks}</td>
                    </tr>
                  )) : <tr><td colSpan="3">No activity for your listings in this period yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
          {stats?.sources?.length > 0 && (
            <section style={{ marginTop: 24 }}>
              <h3>Where views came from</h3>
              <div className="rows">
                {stats.sources.map((source) => (
                  <div className="row" key={source.source}>
                    <b>{source.source}</b>
                    <span className="note">{source.views} views ({source.share}%)</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
