import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "../../../navigation/router-compat.jsx";
import { getJobs } from "../../../api/Jobs.js";

export default function useJobFilters(type) {
  const [params, setParams] = useSearchParams();
  const [rawJobs, setRawJobs] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);

  const q = params.get("q") || "";
  const region = params.get("region") || "";
  const days = params.get("days") || "";
  const sort = params.get("sort") || "newest";
  const typeParam = params.get("type") || "";
  const modeParam = params.get("mode") || "";
  const list = (raw) => (raw ? raw.split(",").filter(Boolean) : []);
  const types = type ? [type] : list(typeParam);
  const modes = list(modeParam);
  const typesKey = types.join(",");
  const modesKey = modes.join(",");

  const [debouncedQ, setDebouncedQ] = useState(q);
  const filterKey = `${debouncedQ}|${region}|${typesKey}|${modesKey}|${days}`;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 250);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    getJobs(
      {
        q: debouncedQ,
        region,
        type: typesKey,
        mode: modesKey,
        days,
      },
      { signal: controller.signal },
    )
      .then((data) => {
        if (active) {
          setRawJobs(data);
          setLoadedKey(filterKey);
        }
      })
      .catch((err) => {
        if (active && err.name !== "AbortError") {
          setRawJobs([]);
          setLoadedKey(filterKey);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [debouncedQ, region, typesKey, modesKey, days, filterKey]);

  const loading = loadedKey !== filterKey;

  const shown = useMemo(() => {
    if (sort === "title") {
      return [...rawJobs].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }
    return rawJobs;
  }, [rawJobs, sort]);

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  }

  function toggleInList(key, value) {
    const current = list(params.get(key) || "");
    const updated = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    setParam(key, updated.join(","));
  }

  function clearAll() {
    const next = new URLSearchParams();
    setParams(next, { replace: true });
  }

  return {
    q,
    region,
    days,
    sort,
    types,
    modes,
    shown,
    loading,
    setParam,
    toggleInList,
    clearAll,
    lockedType: !!type,
  };
}
