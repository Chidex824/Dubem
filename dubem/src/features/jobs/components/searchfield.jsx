"use client";

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "../../../navigation/router-compat.jsx";
import { suggestJobs } from "../../../api/Jobs.js";

export default function SearchField({
  id = "search-q",
  value = "",
  onChange,
  onSelect,
  placeholder = "Job title, skill or organization",
  label = "Search",
}) {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [draft, setDraft] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searching, setSearching] = useState(false);

  const text = draft !== null ? draft : value;

  // Debounce propagating text changes up so typing never triggers Next.js router.replace on every keystroke
  useEffect(() => {
    if (draft === null || !onChange) return undefined;
    const timer = setTimeout(() => {
      onChange(draft);
      setDraft(null);
    }, 250);
    return () => clearTimeout(timer);
  }, [draft, onChange]);

  // Fetch live backend suggestions from /api/jobs/suggest/
  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed.length < 2) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      suggestJobs(trimmed, { signal: controller.signal })
        .then((items) => {
          setSuggestions(items);
          setActiveIndex(-1);
        })
        .catch(() => {})
        .finally(() => setSearching(false));
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  // Close dropdown on click outside
  useEffect(() => {
    function handleOutside(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const visibleSuggestions = text.trim().length >= 2 ? suggestions : [];

  function chooseSuggestion(item) {
    setDraft(null);
    setOpen(false);
    if (onSelect) {
      onSelect(item);
      return;
    }
    if (item.slug) {
      navigate(`/jobs/${item.slug}`);
    } else if (onChange) {
      onChange(item.title);
    }
  }

  function handleKeyDown(event) {
    if (!open || visibleSuggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % visibleSuggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? visibleSuggestions.length - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      chooseSuggestion(visibleSuggestions[activeIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const showMenu = open && text.trim().length >= 2 && (searching || visibleSuggestions.length > 0);
  const listboxId = `${id}-listbox`;

  return (
    <div className="search-field" ref={rootRef}>
      <label className="sr" htmlFor={id}>{label}</label>
      <input
        className="input"
        id={id}
        type="search"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showMenu}
        aria-controls={showMenu ? listboxId : undefined}
        aria-activedescendant={activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined}
        placeholder={placeholder}
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (next.trim().length < 2) {
            setSuggestions([]);
            setSearching(false);
          }
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />

      {showMenu && (
        <div className="search-suggest-menu" id={listboxId} role="listbox" aria-label="Search suggestions">
          {searching && visibleSuggestions.length === 0 && (
            <div className="search-suggest-status">Searching opportunities…</div>
          )}
          {visibleSuggestions.map((item, idx) => (
            <button
              key={item.slug || `${item.title}-${idx}`}
              id={`${id}-opt-${idx}`}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={`search-suggest-item${idx === activeIndex ? " is-active" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chooseSuggestion(item)}
            >
              <span className="search-suggest-main">
                <strong>{item.title}</strong>
                <small>
                  {[item.org, item.location].filter(Boolean).join(" · ")}
                </small>
              </span>
              {item.type && <span className="chip">{item.type}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
