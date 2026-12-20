"use client";

import { NavLink } from "../../../navigation/router-compat.jsx";
import { useAuth } from "../../../auth/AuthContext.jsx";
import Icon from "../../../components/Icon.jsx";

const LINKS = [
  ["/account/applications", "list", "My applications"],
  ["/account/alerts", "bell", "Alerts"],
  ["/account/saved-jobs", "bookmark", "Saved jobs"],
  ["/account/cv", "upload", "CV"],
  ["/account/profile", "user", "Profile"],
];

export default function SeekerLayout({ children }) {
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "there";

  return (
    <section className="panel pad">
      <div className="acct">
        <nav className="side-nav" aria-label="Seeker account">
          {LINKS.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="acct-main">
          <div>
            <h2>Hello, {firstName}</h2>
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
