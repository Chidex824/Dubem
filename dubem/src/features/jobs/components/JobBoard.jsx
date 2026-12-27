import JobCard from "./JobCard.jsx";
import useSavedJobs from "../hooks/useSavedJobs.js";
import { Link } from "../../../navigation/router-compat.jsx";
import { useAuth } from "../../../auth/AuthContext.jsx";

const TYPES = [["job", "Jobs"], ["internship", "Internships"], ["fellowship", "Fellowships"], ["volunteer", "Volunteer"]];
const MODES = [["remote", "Remote"], ["hybrid", "Hybrid"], ["onsite", "Onsite"]];
const POSTED_WINDOWS = [
  ["", "Any time"],
  ["1", "Last 24 hours"],
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
];

export default function JobBoard({ filters }) {
  const { types, modes, days, sort, shown, loading, setParam, toggleInList, clearAll, lockedType } = filters;
  const saved = useSavedJobs();
  const { role } = useAuth();

  return (
    <div className="board">
      <aside className="filters" aria-label="Filters">
        <div className="filters-card">
          <div className="filters-card-head">
            <h3>Filters</h3>
            <button type="button" className="filters-clear" onClick={clearAll}>
              Clear all
            </button>
          </div>

          <fieldset>
            <legend>Opportunity type</legend>
            {TYPES.map(([v, label]) => (
              <label key={v}>
                <input
                  type="checkbox"
                  checked={types.includes(v)}
                  disabled={lockedType}
                  onChange={() => toggleInList("type", v)}
                />{" "}
                {label}
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>Work mode</legend>
            {MODES.map(([v, label]) => (
              <label key={v}>
                <input
                  type="checkbox"
                  checked={modes.includes(v)}
                  onChange={() => toggleInList("mode", v)}
                />{" "}
                {label}
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>Date posted</legend>
            {POSTED_WINDOWS.map(([v, label]) => (
              <label key={label}>
                <input
                  type="radio"
                  name="days"
                  checked={days === v}
                  onChange={() => setParam("days", v)}
                />{" "}
                {label}
              </label>
            ))}
          </fieldset>
        </div>

        <div className="save-search-card">
          <h4>Save this search</h4>
          <p>Get an email when new listings match your filters.</p>
          <Link
            className="btn btn-primary btn-sm"
            to={role === "seeker" ? "/account/alerts" : "/signup"}
          >
            Create alert
          </Link>
        </div>
      </aside>

      <div>
        <div className="board-head">
          <h3>
            {loading
              ? "Searching opportunities…"
              : `${shown.length} ${shown.length === 1 ? "opportunity" : "opportunities"} found`}
          </h3>
          <div className="board-sort">
            <label htmlFor="board-sort-select">Sort by</label>
            <select
              id="board-sort-select"
              className="select"
              value={sort}
              onChange={(e) => setParam("sort", e.target.value)}
            >
              <option value="newest">Newest</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
        </div>
        <div className="jobs">
          {!loading && shown.length === 0 && (
            <div className="empty">
              <h4>Nothing matches these filters</h4>
              <p>Try removing a filter or searching for something broader.</p>
            </div>
          )}
          {shown.map((j) => (
            <JobCard
              key={j.slug}
              job={j}
              saved={saved.slugs.includes(j.slug)}
              onToggleSave={saved.toggle}
              saveError={saved.error}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
