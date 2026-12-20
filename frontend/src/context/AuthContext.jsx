import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../services/api";

const AuthContext = createContext(null);

function userFromToken(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
    return { id: payload.sub, role: payload.role, name: "", email: "" };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("swm_token");
    if (!token) {
      setLoading(false);
      return;
    }
    let cachedUser = null;
    try {
      cachedUser = JSON.parse(localStorage.getItem("swm_user") || "null");
    } catch {
      localStorage.removeItem("swm_user");
    }
    setUser(cachedUser || userFromToken(token));
    api.me().then((res) => {
      localStorage.setItem("swm_user", JSON.stringify(res.data.user));
      setUser(res.data.user);
    }).catch((error) => {
      if (error.code === "UNAUTHORIZED") {
        localStorage.removeItem("swm_token");
        localStorage.removeItem("swm_user");
        setUser(null);
      }
    }).finally(() => setLoading(false));
  }, []);

  function authenticate(result) {
    localStorage.setItem("swm_token", result.data.token);
    localStorage.setItem("swm_user", JSON.stringify(result.data.user));
    setUser(result.data.user);
  }

  function logout() {
    localStorage.removeItem("swm_token");
    localStorage.removeItem("swm_user");
    setUser(null);
  }

  const value = useMemo(() => ({ user, loading, authenticate, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
