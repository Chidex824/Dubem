import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

export default function RequireRole({ roles, children }) {
  const { role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <section className="panel pad"><p className="note">Checking your session...</p></section>;
  }
  if (role === "guest") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!roles.includes(role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}