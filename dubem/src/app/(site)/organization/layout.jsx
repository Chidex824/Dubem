"use client";

import RequiredRole from "../../../auth/RequiredRole.jsx";
import OrganizationLayoutView from "../../../features/organizations/pages/OrganizationLayout.jsx";

export default function OrganizationRouteLayout({ children }) {
  return (
    <RequiredRole roles={["org"]}>
      <OrganizationLayoutView>{children}</OrganizationLayoutView>
    </RequiredRole>
  );
}
