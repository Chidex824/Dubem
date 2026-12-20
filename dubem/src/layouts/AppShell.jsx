"use client";

import SiteHeader from "./SiteHeader.jsx";
import Footer from "./Footer.jsx";

export default function AppShell({ children }) {
  return (
    <div className="shell">
      <SiteHeader />
      <main>{children}</main>
      <Footer />
    </div>
  );
}