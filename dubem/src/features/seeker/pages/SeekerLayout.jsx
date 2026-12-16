import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../../auth/AuthContext.jsx";
import EmailVerificationNotice from "../../../components/EmailVerificationNotice.jsx";
import Icon from "../../../components/Icon.jsx";

const LINKS = [
  ["/account/applications", "list", "My applications"],
  ["/account/alerts", "bell", "Alerts"],
  ["/account/saved-jobs", "bookmark", "Saved jobs"],
  ["/account/cv", "upload", "CV"],
  ["/account/profile", "user", "Profile"],
];

export default function SeekerLayout() {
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
            {user?.emailVerified
              ? <div className="banner banner-ok" style={{ marginTop: 10, display: "inline-flex" }}><Icon name="shield" />Email verified</div>
              : <EmailVerificationNotice />}
          </div>
          <Outlet />
        </div>
      </div>
    </section>
  );
}
