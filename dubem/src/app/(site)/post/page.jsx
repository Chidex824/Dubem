"use client";

import { Navigate } from "../../../navigation/router-compat.jsx";
import RequiredRole from "../../../auth/RequiredRole.jsx";

export default function PostPage() {
  return (
    <RequiredRole roles={["org"]}>
      <Navigate to="/organization/listings" replace />
    </RequiredRole>
  );
}
