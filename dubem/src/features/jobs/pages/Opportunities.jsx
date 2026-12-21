import useJobFilters from "../hooks/useJobFilters.jsx";
import JobBoard from "../components/JobBoard.jsx";
import Search from "../components/search.jsx";

export default function Opportunities({ type, title = "All opportunities" }) {
  const filters = useJobFilters(type);
  const { q, region, setParam } = filters;

  return (
    <>
      <div className="org-hero" style={{ paddingBlock: 28 }}>
        <h2 style={{ fontSize: "2rem" }}>{title}</h2>
        <Search
          q={q}
          region={region}
          inputId="oq"
          regionId="oregion"
          style={{ marginTop: 16, gridTemplateColumns: "1.5fr 1fr auto" }}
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