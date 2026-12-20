"use client";

import RequiredRole from "../../../auth/RequiredRole.jsx";
import Admin from "../../../content-pages/Admin.jsx";

export default function AdminPage() {
  return (
    <RequiredRole roles={["admin"]}>
      <Admin />
    </RequiredRole>
  );
}
