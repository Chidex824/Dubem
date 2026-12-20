"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getToken, logout as apiLogout, me, setToken as persistToken } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    const storedToken = getToken();
    if (storedToken) setTokenState(storedToken);
    else setLoading(false);
    setInitialized(true);
  }, []);

  useEffect(() => {
    if (!initialized) return undefined;
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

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
          setTokenState(null);
          setUser(null);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [initialized, token]);

  const signIn = (nextUser, nextToken) => {
    if (nextToken) {
      persistToken(nextToken);
      setTokenState(nextToken);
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
    setTokenState(null);
    setUser(null);
  };

  const value = {
    user,
    token,
    role: user?.role ?? "guest",
    loading,
    signIn,
    signOut,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}