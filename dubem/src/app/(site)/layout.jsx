import { Suspense } from "react";
import AppShell from "../../layouts/AppShell.jsx";

export default function SiteLayout({ children }) {
  return (
    <AppShell>
      <Suspense fallback={<section className="panel pad"><p className="note">Loading page...</p></section>}>
        {children}
      </Suspense>
    </AppShell>
  );
}
