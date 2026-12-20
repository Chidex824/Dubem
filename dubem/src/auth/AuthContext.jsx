"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { getToken, logout as apiLogout, me, setToken as persistToken, subscribeToToken } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const token = useSyncExternalStore(subscribeToToken, getToken, () => null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return undefined;

    let active = true;
    me()
      .then((data) => {
        if (active) {
          setUser(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          persistToken(null);
          setUser(null);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const signIn = (nextUser, nextToken) => {
    if (nextToken) {
      persistToken(nextToken);
    }
    setUser(nextUser);
  };

  const refreshUser = useCallback(async () => {
    const updatedUser = await me();
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const signOut = async () => {
    try {
      await apiLogout();
    } catch {
      // ignore server-side logout failure; clear client session anyway
    }
    persistToken(null);
    setUser(null);
  };

  const currentUser = token ? user : null;
  const value = {
    user: currentUser,
    token,
    role: currentUser?.role ?? "guest",
    loading: Boolean(token) && loading,
    signIn,
    signOut,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}