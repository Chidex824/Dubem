"use client";

import { NavLink } from "../../../navigation/router-compat.jsx";
import Icon from "../../../components/Icon.jsx";

const LINKS = [
  ["/organization/listings", "list", "Listings and applications"],
  ["/organization/analytics", "chart", "Analytics"],
  ["/organization/profile", "user", "Organization profile"],
];

export default function OrganizationLayout({ children }) {
  return (
    <section className="panel pad">
      <div className="acct">
        <nav className="side-nav" aria-label="Organization workspace">
          {LINKS.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="acct-main">        {children}</div>
      </div>
    </section>
  );
}
