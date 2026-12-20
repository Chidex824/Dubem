"use client";

import RequiredRole from "../../../auth/RequiredRole.jsx";
import SeekerLayout from "../../../features/seeker/pages/SeekerLayout.jsx";

export default function AccountLayout({ children }) {
  return (
    <RequiredRole roles={["seeker"]}>
      <SeekerLayout>{children}</SeekerLayout>
    </RequiredRole>
  );
}
