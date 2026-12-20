"use client";

import { AuthProvider } from "../auth/AuthContext.jsx";

export default function Providers({ children }) {
  return <AuthProvider>{children}</AuthProvider>;
}
