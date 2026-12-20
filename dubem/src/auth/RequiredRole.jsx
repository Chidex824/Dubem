import { Navigate, useLocation } from "../navigation/router-compat.jsx";
import { useAuth } from "./AuthContext.jsx";

export default function RequireRole({ roles, children }) {
  const { role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <section className="panel pad"><p className="note">Checking your session...</p></section>;
  }
  if (role === "guest") {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!roles.includes(role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}