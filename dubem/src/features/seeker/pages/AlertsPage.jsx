import { useEffect, useState } from "react";
import { alerts, createAlert, deleteAlert, updateAlert } from "../../../api/client.js";

const TYPES = [["", "Any type"], ["job", "Job"], ["internship", "Internship"], ["fellowship", "Fellowship"], ["volunteer", "Volunteer"]];
const MODES = [["", "Any mode"], ["remote", "Remote"], ["hybrid", "Hybrid"], ["onsite", "Onsite"]];
const REGIONS = ["Nigeria", "Ghana", "Kenya", "Remote", "United Kingdom", "Africa"];
const initialForm = { name: "", q: "", type: "", mode: "", country: "", frequency: "daily" };

export default function AlertsPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    alerts()
      .then((data) => { if (active) setItems(data); })
      .catch((err) => { if (active) setError(err.message || "Could not load your alerts."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const name = form.name.trim() || form.q.trim() || `${form.type || "Opportunities"}${form.country ? ` in ${form.country}` : ""}`;
      const created = await createAlert({ ...form, name });
      setItems((current) => [created, ...current]);
      setForm(initialForm);
    } catch (err) {
      setError(err.message || "Could not create this alert.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(item) {
    setError("");
    try {
      const updated = await updateAlert(item.id, { on: !item.on });
      setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry));
    } catch (err) {
      setError(err.message || "Could not update this alert.");
    }
  }

  async function remove(item) {
    setError("");
    try {
      await deleteAlert(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err) {
      setError(err.message || "Could not delete this alert.");
    }
  }

  return (
    <section aria-labelledby="alerts-heading">
      <div className="sec-head">
        <h3 id="alerts-heading">Saved searches and alerts</h3>
        <span className="note">{items.length} {items.length === 1 ? "alert" : "alerts"}</span>
      </div>
      {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
      {loading ? <p className="note">Loading your alerts...</p> : (
        <div className="rows">
          {items.map((item) => (
            <div className="row" key={item.id}>
              <div className="grow">
                <b>{item.name}</b>
                <div className="meta">
                  {[item.q, item.type, item.mode, item.country].filter(Boolean).map((value) => (
                    <span className="chip" key={value}>{value}</span>
                  ))}
                </div>
                <span className="note">{item.frequency} email</span>
              </div>
              <div className="row-tools">
                <label className="switch">
                  <input type="checkbox" checked={item.on} aria-label={`Alert ${item.on ? "on" : "off"}`} onChange={() => toggle(item)} />
                  <span></span>
                </label>
                <button className="icon-btn del" type="button" aria-label={`Delete ${item.name}`} onClick={() => remove(item)}>×</button>
              </div>
            </div>
          ))}
          {!items.length && <p className="note">No alerts yet. Save a search below to get updates.</p>}
        </div>
      )}

      <form className="new-alert" onSubmit={submit}>
        <div className="field">
          <label htmlFor="alert-name">Alert name</label>
          <input className="input" id="alert-name" value={form.name} maxLength={80}
            onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Optional" />
        </div>
        <div className="field">
          <label htmlFor="alert-keyword">Keyword</label>
          <input className="input" id="alert-keyword" value={form.q}
            onChange={(event) => setForm({ ...form, q: event.target.value })} placeholder="e.g. data analyst" />
        </div>
        <div className="field">
          <label htmlFor="alert-type">Type</label>
          <select className="select" id="alert-type" value={form.type}
            onChange={(event) => setForm({ ...form, type: event.target.value })}>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-mode">Work mode</label>
          <select className="select" id="alert-mode" value={form.mode}
            onChange={(event) => setForm({ ...form, mode: event.target.value })}>
            {MODES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-country">Location</label>
          <select className="select" id="alert-country" value={form.country}
            onChange={(event) => setForm({ ...form, country: event.target.value })}>
            <option value="">Anywhere</option>
            {REGIONS.map((region) => <option key={region}>{region}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-frequency">Email frequency</label>
          <select className="select" id="alert-frequency" value={form.frequency}
            onChange={(event) => setForm({ ...form, frequency: event.target.value })}>
            <option value="instant">Instant</option>
            <option value="daily">Daily</option>
          </select>
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Create alert"}
        </button>
      </form>
    </section>
  );
}
