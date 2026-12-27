"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, Link, useLocation } from "../navigation/router-compat.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import Icon from "../components/Icon.jsx";
import AccountMenu from "./AccountMenu.jsx";

const JOB_LINKS = [
  ["/opportunities", "Opportunities"],
  ["/jobs", "Jobs"],
  ["/internships", "Internships"],
  ["/fellowships", "Fellowships"],
];

export default function SiteHeader() {
  const { user, role, signOut, loading } = useAuth();
  const headerRef = useRef(null);
  const location = useLocation();
  const [menuState, setMenuState] = useState({ name: null, pathname: location.pathname });
  const open = menuState.pathname === location.pathname ? menuState.name : null;
  const isJobsPage = ["/opportunities", "/jobs", "/internships", "/fellowships"]
    .some((path) => location.pathname === path || location.pathname.startsWith(`${path}/`));
  const showBrowseLinks = !loading && role !== "org";
  const postJobPath = role === "org" ? "/organization/listings#post-form" : "/signup?role=hire";
  const needsEmailVerification = Boolean(user) && (
    role === "org"
      ? !user.organization?.companyEmailVerified
      : role === "seeker" && !user.emailVerified
  );

  const initials = user ? user.name.split(" ").map((w) => w[0]).slice(0, 2).join("") : "";
  const setOpen = useCallback((name) => {
    setMenuState({ name, pathname: location.pathname });
  }, [location.pathname]);
  const toggle = (which) => setOpen(open === which ? null : which);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    const onClick = (e) => headerRef.current && !headerRef.current.contains(e.target) && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [setOpen]);

  return (
    <header className="navwrap" ref={headerRef}>
      <div className="nav">
        <Link className="logo" to="/"><i>D</i>Dubem</Link>

        {showBrowseLinks && (
          <nav className="nav-links" aria-label="Main">
            <NavLink to="/">Home</NavLink>
            <div className="nav-job-menu">
              <button
                className={isJobsPage ? "nav-job-trigger active" : "nav-job-trigger"}
                type="button"
                aria-haspopup="true"
                aria-expanded={open === "jobs"}
                onClick={() => toggle("jobs")}
              >
                Jobs <Icon name="chev" small />
              </button>
              {open === "jobs" && (
                <div className="nav-job-dropdown">
                  {JOB_LINKS.map(([to, label]) => (
                    <NavLink key={to} to={to}>{label}</NavLink>
                  ))}
                </div>
              )}
            </div>
            <NavLink to="/for-organizations">For employers</NavLink>
            <NavLink to="/how-it-works">How it works</NavLink>
          </nav>
        )}

        <div className="nav-actions">
          {needsEmailVerification && (
            <div className="notification-wrap">
              <button
                className="notification-button"
                type="button"
                aria-label={role === "org" ? "Notifications: verify company email" : "Notifications: verify email"}
                aria-expanded={open === "notifications"}
                aria-controls="verification-notification"
                onClick={() => toggle("notifications")}
              >
                <Icon name="bell" />
                <span className="notification-dot" aria-hidden="true" />
              </button>
              {open === "notifications" && (
                <div className="notification-menu" id="verification-notification" role="region" aria-label="Notifications">
                  <b>{role === "org" ? "Verify your company email" : "Verify your email"}</b>
                  <p>
                    {role === "org"
                      ? `Check ${user.organization?.companyEmail || "your company inbox"} to verify your organization email.`
                      : `Check ${user.email} to verify your account and unlock seeker features.`}
                  </p>
                  <Link className="btn btn-primary btn-sm" to="/verify-email" onClick={() => setOpen(null)}>
                    View notification
                  </Link>
                </div>
              )}
            </div>
          )}

          {role === "guest" && (
            <span className="nav-pair">
              <Link className="btn btn-ghost btn-sm" to="/login">Sign in</Link>
              <Link className="btn btn-primary btn-sm" to={postJobPath}>Post a job</Link>
            </span>
          )}

          {role === "org" && (
            <Link className="btn btn-ghost btn-sm" to={postJobPath}><Icon name="plus" small />Post</Link>
          )}

          {user && (
            <div className="acct-wrap">
              <button className="avatar" type="button" aria-haspopup="true"
                      aria-expanded={open === "avatar"} aria-label="Account menu"
                      onClick={() => toggle("avatar")}>
                {initials}
              </button>
              <div className={open === "avatar" ? "menu open" : "menu"}>
                <AccountMenu user={user} role={role} onSignOut={signOut} />
              </div>
            </div>
          )}

          <button className="menu-btn" type="button" aria-label={open === "sheet" ? "Close menu" : "Open menu"}
                  aria-expanded={open === "sheet"} onClick={() => toggle("sheet")}>
            <Icon name={open === "sheet" ? "x" : "menu"} />
          </button>
        </div>
      </div>

      <div className={open === "sheet" ? "msheet open" : "msheet"}>
        {showBrowseLinks && (
          <div className="ms-links">
            <NavLink to="/">Home<Icon name="chev" small /></NavLink>
            <span className="ms-section-label">Jobs</span>
            {JOB_LINKS.map(([to, label]) => (
              <NavLink key={to} to={to}>{label}<Icon name="chev" small /></NavLink>
            ))}
            <NavLink to="/for-organizations">For employers<Icon name="chev" small /></NavLink>
            <NavLink to="/how-it-works">How it works<Icon name="chev" small /></NavLink>
          </div>
        )}
        <div className="ms-acct">
          {role === "guest" ? (
            <>
              <Link className="btn btn-ghost" to="/login">Sign in</Link>
              <Link className="btn btn-primary" to={postJobPath}>Post a job</Link>
            </>
          ) : (
            <AccountMenu user={user} role={role} onSignOut={signOut} />
          )}
        </div>
      </div>
    </header>
  );
}