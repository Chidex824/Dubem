import { useEffect, useState } from "react";
import { useSearchParams } from "../../../navigation/router-compat.jsx";
import { getJobs } from "../../../api/Jobs.js";

export default function useJobFilters(type) {
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);

  const q = params.get("q") || "";
  const region = params.get("region") || "";
  const typeParam = params.get("type") || "";
  const modeParam = params.get("mode") || "";
  const list = (raw) => (raw ? raw.split(",").filter(Boolean) : []);
  const types = type ? [type] : list(typeParam);
  const modes = list(modeParam);
  const typesKey = types.join(",");
  const modesKey = modes.join(",");

  const [debouncedQ, setDebouncedQ] = useState(q);
  const filterKey = `${debouncedQ}|${region}|${typesKey}|${modesKey}`;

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
      },
      { signal: controller.signal },
    )
      .then((data) => {
        if (active) {
          setShown(data);
          setLoadedKey(filterKey);
        }
      })
      .catch((err) => {
        if (active && err.name !== "AbortError") {
          setShown([]);
          setLoadedKey(filterKey);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [debouncedQ, region, typesKey, modesKey, filterKey]);

  const loading = loadedKey !== filterKey;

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

  return { q, region, types, modes, shown, loading, setParam, toggleInList, lockedType: !!type };
}