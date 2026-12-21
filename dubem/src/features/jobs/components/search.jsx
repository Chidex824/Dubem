"use client";

import Icon from "../../../components/Icon.jsx";
import SearchField from "./searchfield.jsx";

const REGIONS = ["Africa", "Remote-Global", "Europe", "North America", "Asia"];

export default function Search({
  q = "",
  region = "",
  type = "",
  showType = false,
  inputId = "oq",
  regionId = "oregion",
  typeId = "ptype",
  onQueryChange,
  onRegionChange,
  onTypeChange,
  onSubmit,
  onSelectSuggestion,
  style,
}) {
  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const inputEl = event.currentTarget.querySelector(`#${inputId}`);
    const submittedQ = inputEl ? inputEl.value : String(formData.get("q") || q);
    if (onSubmit) {
      onSubmit({ q: submittedQ, region, type });
    }
  }

  return (
    <form
      className="searchbar"
      role="search"
      style={style}
      onSubmit={handleSubmit}
    >
      <SearchField
        id={inputId}
        value={q}
        onChange={onQueryChange}
        onSelect={onSelectSuggestion}
      />

      <label className="sr" htmlFor={regionId}>Region</label>
      <select
        className="select"
        id={regionId}
        value={region}
        onChange={(e) => onRegionChange?.(e.target.value)}
      >
        <option value="">Anywhere</option>
        {REGIONS.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </select>

      {showType && (
        <>
          <label className="sr" htmlFor={typeId}>Type</label>
          <select
            className="select"
            id={typeId}
            value={type}
            onChange={(e) => onTypeChange?.(e.target.value)}
          >
            <option value="">All types</option>
            <option value="job">Jobs</option>
            <option value="internship">Internships</option>
            <option value="fellowship">Fellowships</option>
            <option value="volunteer">Volunteer</option>
          </select>
        </>
      )}

      <button className="btn btn-primary" type="submit">
        <Icon name="search" />
        Search
      </button>
    </form>
  );
}
