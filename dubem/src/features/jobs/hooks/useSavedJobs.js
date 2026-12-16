import { useCallback, useEffect, useState } from "react";
import { saveJob, savedJobs, unsaveJob } from "../../../api/client.js";
import { useAuth } from "../../../auth/AuthContext.jsx";

export default function useSavedJobs() {
  const { role, user } = useAuth();
  const [slugs, setSlugs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (role !== "seeker" || !user?.emailVerified) return () => { active = false; };

    savedJobs()
      .then((items) => { if (active) setSlugs(items.map((item) => item.slug)); })
      .catch((err) => { if (active) setError(err.message || "Could not load saved jobs."); });
    return () => { active = false; };
  }, [role, user?.id, user?.emailVerified]);

  const toggle = useCallback(async (slug) => {
    setError("");
    if (role !== "seeker") {
      setError(role === "guest" ? "Sign in as a seeker to save jobs." : "Only seeker accounts can save jobs.");
      return;
    }
    if (!user?.emailVerified) {
      setError("Verify your email before saving jobs.");
      return;
    }

    const isSaved = slugs.includes(slug);
    try {
      if (isSaved) await unsaveJob(slug);
      else await saveJob(slug);
      setSlugs((current) => isSaved
        ? current.filter((savedSlug) => savedSlug !== slug)
        : current.includes(slug) ? current : [...current, slug]);
    } catch (err) {
      setError(err.message || "Could not update saved jobs.");
    }
  }, [role, slugs, user?.emailVerified]);

  return {
    slugs: role === "seeker" && user?.emailVerified ? slugs : [],
    error,
    toggle,
  };
}
