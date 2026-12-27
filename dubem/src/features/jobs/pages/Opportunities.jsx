import useJobFilters from "../hooks/useJobFilters.jsx";
import JobBoard from "../components/JobBoard.jsx";
import Search from "../components/search.jsx";
import { Link } from "../../../navigation/router-compat.jsx";

export default function Opportunities({ type, title = "Jobs and opportunities" }) {
  const filters = useJobFilters(type);
  const { q, region, setParam } = filters;

  return (
    <>
      <div className="org-hero" style={{ paddingBlock: 32 }}>
        <p className="crumb-trail">
          <Link to="/">Home</Link> / {title}
        </p>
        <h2 style={{ fontSize: "2.1rem" }}>{title}</h2>
        <p style={{ marginTop: 8 }}>
          Search listings from verified organizations in Nigeria and around the world.
        </p>
        <Search
          q={q}
          region={region}
          inputId="oq"
          regionId="oregion"
          style={{ marginTop: 20, gridTemplateColumns: "1.5fr 1fr auto" }}
          onQueryChange={(val) => setParam("q", val)}
          onRegionChange={(val) => setParam("region", val)}
          onSubmit={({ q: submittedQ }) => setParam("q", submittedQ)}
          onSelectSuggestion={(item) => setParam("q", item.title)}
        />
      </div>

      <JobBoard filters={filters} />
    </>
  );
}
