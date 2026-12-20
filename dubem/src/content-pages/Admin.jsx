import { useEffect, useState } from "react";
import LineChart from "../components/LineChart.jsx";
import { adminAnalytics, adminQueue, approveListing, rejectListing, DJANGO_ADMIN_URL } from "../api/client.js";

function dateLabel(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function chartAxis(values) {
  const step = Math.max(1, Math.ceil(Math.max(...values, 0) / 4));
  return { max: step * 4, ticks: [0, step, step * 2, step * 3, step * 4] };
}

function displaySource(source) {
  return source.charAt(0).toUpperCase() + source.slice(1);
}

export default function Admin() {
  const [days, setDays] = useState(14);
  const [analytics, setAnalytics] = useState(null);
  const [queue, setQueue] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState("");
  const [rejectingSlug, setRejectingSlug] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([adminAnalytics(days), adminQueue()])
      .then(([nextAnalytics, nextQueue]) => {
        if (active) {
          setAnalytics(nextAnalytics);
          setQueue(nextQueue);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load admin data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [days]);

  async function approve(slug) {
    setError("");
    setNotice(null);
    setBusySlug(slug);
    try {
      const result = await approveListing(slug);
      const channelStatus = result?.distribution?.whatsapp;
      const shareRequested = queue.find((listing) => listing.slug === slug)?.shareWhatsapp;
      if (channelStatus === "ok") {
        setNotice({ type: "ok", message: "Listing approved and published on the site and WhatsApp channel." });
      } else if (channelStatus === "skipped" && !shareRequested) {
        setNotice({ type: "info", message: "Listing is live on the site. WhatsApp sharing was not requested." });
      } else if (channelStatus === "skipped") {
        setNotice({ type: "warn", message: "Listing is live on the site, but WhatsApp was skipped. Check the backend webhook configuration." });
      } else if (channelStatus === "failed") {
        setNotice({ type: "warn", message: "Listing is live on the site, but WhatsApp delivery failed. Check the backend distribution log and webhook." });
      } else if (channelStatus === "pending" && !shareRequested) {
        setNotice({ type: "info", message: "Listing is live on the site. WhatsApp sharing was not requested." });
      } else if (channelStatus === "pending") {
        setNotice({ type: "info", message: "Listing is live on the site. WhatsApp delivery is processing in the background." });
      } else {
        setNotice({ type: "info", message: "Listing was approved and is live on the site, but no WhatsApp delivery status was returned." });
      }
      setQueue((current) => current.filter((listing) => listing.slug !== slug));
      setAnalytics((current) => current ? {
        ...current,
        tiles: {
          ...current.tiles,
          pendingListings: Math.max(0, current.tiles.pendingListings - 1),
          liveListings: current.tiles.liveListings + 1,
        },
      } : current);
    } catch (err) {
      setError(err.message || "Could not approve this listing.");
    } finally {
      setBusySlug("");
    }
  }

  async function reject(e, slug) {
    e.preventDefault();
    const reason = rejectReason.trim();
    if (!reason) {
      setError("Enter a reason before rejecting this listing.");
      return;
    }

    setError("");
    setNotice(null);
    setBusySlug(slug);
    try {
      await rejectListing(slug, reason);
      setNotice({ type: "ok", message: "Listing rejected. The organization will receive the reason." });
      setQueue((current) => current.filter((listing) => listing.slug !== slug));
      setAnalytics((current) => current ? {
        ...current,
        tiles: { ...current.tiles, pendingListings: Math.max(0, current.tiles.pendingListings - 1) },
      } : current);
      setRejectingSlug("");
      setRejectReason("");
    } catch (err) {
      setError(err.message || "Could not reject this listing.");
    } finally {
      setBusySlug("");
    }
  }

  const perDay = analytics?.perDay ?? [];
  const labels = perDay.map((entry) => dateLabel(entry.date));
  const viewAxis = chartAxis(perDay.map((entry) => entry.views));
  const applyAxis = chartAxis(perDay.map((entry) => entry.applyClicks));
  const tiles = analytics ? [
    ["Page views", analytics.tiles.pageViews],
    ["Apply clicks", analytics.tiles.applyClicks],
    ["Live listings", analytics.tiles.liveListings],
    ["Pending review", analytics.tiles.pendingListings],
    ["Active alerts", analytics.tiles.activeAlerts],
    ["New accounts", analytics.tiles.newSignups],
  ] : [];
  const sources = analytics?.sources ?? [];
  const maxSourceViews = Math.max(...sources.map((item) => item.views), 1);

  return (
    <section className="panel pad">
      <div className="sec-head">
        <div>
          <h2 style={{ fontSize: "1.7rem" }}>Admin overview</h2>
          <p className="note">Live analytics and listing moderation from your Django backend.</p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap" }}>
          <label className="field">
            <span>Reporting period</span>
            <select className="select" value={days} onChange={(e) => {
              setError("");
              setLoading(true);
              setDays(Number(e.target.value));
            }}>
              {[7, 14, 30, 90].map((period) => <option key={period} value={period}>Last {period} days</option>)}
            </select>
          </label>
          {DJANGO_ADMIN_URL && (
            <a className="btn btn-ghost" href={DJANGO_ADMIN_URL} target="_blank" rel="noopener noreferrer">
              Open Django admin
            </a>
          )}
        </div>
      </div>

      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {notice && <div className={`banner banner-${notice.type}`} role={notice.type === "warn" ? "alert" : "status"}><div>{notice.message}</div></div>}
      {loading && <p className="note" role="status">Loading dashboard data...</p>}

      {!loading && analytics && (
        <>
          <div className="tiles" style={{ marginTop: 14 }}>
            {tiles.map(([label, value]) => (
              <div className="tile" key={label}>
                <span>{label}</span>
                <b>{Number(value).toLocaleString()}</b>
                <small>Last {analytics.days} days</small>
              </div>
            ))}
          </div>

          <div className="charts">
            <div className="card chart">
              <h3>Page views per day</h3>
              <LineChart
                name="Page views per day"
                data={perDay.map((entry) => entry.views)}
                yMax={viewAxis.max}
                ticks={viewAxis.ticks}
                labels={labels}
              />
            </div>
            <div className="card chart">
              <h3>Traffic sources</h3>
              {sources.length ? (
                <div className="bars">
                  {sources.map((item) => (
                    <div className="bar-row" key={item.source}>
                      <span>{displaySource(item.source)}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(item.views / maxSourceViews) * 100}%` }} />
                      </div>
                      <b>{item.share}%</b>
                    </div>
                  ))}
                </div>
              ) : <p className="note">No traffic source data for this period yet.</p>}
            </div>
          </div>

          <div className="card chart" style={{ marginTop: 14 }}>
            <h3>Apply clicks per day</h3>
            <LineChart
              name="Apply clicks per day"
              data={perDay.map((entry) => entry.applyClicks)}
              yMax={applyAxis.max}
              ticks={applyAxis.ticks}
              labels={labels}
            />
          </div>

          <div className="sec-head" style={{ marginTop: 28 }}>
            <h3 style={{ fontSize: "1.25rem" }}>Top listings</h3>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Listing</th><th>Views</th><th>Apply clicks</th></tr></thead>
              <tbody>
                {analytics.listings.length ? analytics.listings.map((listing) => (
                  <tr key={listing.slug}>
                    <td><div className="t">{listing.title}</div></td>
                    <td>{listing.views.toLocaleString()}</td>
                    <td>{listing.applyClicks.toLocaleString()}</td>
                  </tr>
                )) : <tr><td colSpan="3">No listing activity for this period yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="sec-head" style={{ marginTop: 28 }}>
        <h3 style={{ fontSize: "1.25rem" }}>Moderation queue</h3>
        <span className="note">{queue.length} awaiting review</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Listing</th><th>Organization</th><th>Submitted</th><th>Flags</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {!loading && queue.length === 0 ? (
              <tr><td colSpan="5">No listings are waiting for review.</td></tr>
            ) : queue.map((listing) => (
              <tr key={listing.slug}>
                <td>
                  <div className="t">{listing.title}</div>
                  <div className="s">{[listing.type, listing.city, listing.country].filter(Boolean).join(" · ")}</div>
                  <details style={{ marginTop: 8 }}>
                    <summary style={{ cursor: "pointer", color: "var(--blue-600)", fontWeight: 600 }}>Review full posting</summary>
                    <div className="card" style={{ marginTop: 8, padding: 12 }}>
                      <p>{listing.summary}</p>
                      <p><b>Work mode:</b> {listing.mode} · <b>Employment:</b> {listing.employmentType || "Not specified"}</p>
                      <p><b>Pay:</b> {listing.pay || "Not specified"} · <b>Closes:</b> {listing.closesAt || "Not specified"}</p>
                      <p><b>Application:</b> {listing.applicationMethod === "in_app" ? "Apply on Dubem" : "External"}{listing.applyUrl ? ` — ${listing.applyUrl}` : ""}</p>
                      <p><b>WhatsApp sharing:</b> {listing.shareWhatsapp ? "Requested" : "Not requested"}</p>
                      {listing.responsibilities?.length > 0 && (
                        <div><b>Responsibilities</b><ul>{listing.responsibilities.map((item, index) => <li key={`${index}-${String(item)}`}>{String(item)}</li>)}</ul></div>
                      )}
                      {listing.requirements?.length > 0 && (
                        <div><b>Requirements</b><ul>{listing.requirements.map((item, index) => <li key={`${index}-${String(item)}`}>{String(item)}</li>)}</ul></div>
                      )}
                      {listing.details && Object.keys(listing.details).length > 0 && (
                        <p><b>Additional details:</b> {Object.entries(listing.details).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join(" · ")}</p>
                      )}
                    </div>
                  </details>
                </td>
                <td>{listing.org}<div className="s">{listing.orgEmail}</div></td>
                <td>{new Date(listing.createdAt).toLocaleDateString()}</td>
                <td>{listing.flags.length ? listing.flags.join(", ") : "No automated flags"}</td>
                <td>
                  {rejectingSlug === listing.slug ? (
                    <form className="acts-cell" onSubmit={(e) => reject(e, listing.slug)}>
                      <input
                        className="input"
                        aria-label={`Reason for rejecting ${listing.title}`}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        maxLength={300}
                        placeholder="Reason"
                        required
                      />
                      <button className="btn btn-primary btn-sm" type="submit" disabled={busySlug === listing.slug}>
                        Reject
                      </button>
                      <button className="btn btn-ghost btn-sm" type="button" onClick={() => {
                        setRejectingSlug("");
                        setRejectReason("");
                      }}>Cancel</button>
                    </form>
                  ) : (
                    <div className="acts-cell">
                      <button
                        className="btn btn-ghost btn-sm"
                        type="button"
                        onClick={() => setRejectingSlug(listing.slug)}
                        disabled={Boolean(busySlug)}
                      >
                        Reject
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        type="button"
                        onClick={() => approve(listing.slug)}
                        disabled={Boolean(busySlug)}
                      >
                        {busySlug === listing.slug ? "Approving..." : "Approve"}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        Analytics are loaded from Django. Approving a listing publishes it and triggers its configured distribution.
      </p>
    </section>
  );
}
