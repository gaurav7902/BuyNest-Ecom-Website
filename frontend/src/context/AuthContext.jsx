import { createContext, useState, useEffect } from "react";
import { apiFetch } from "../config/api";

const AuthContext = createContext();

const STORAGE_KEY = "userInfo";

// Only non-secret profile fields are kept in localStorage so the UI can render
// immediately. The credential itself is an httpOnly cookie that JavaScript
// cannot read; the server is always the source of truth for who is logged in.
const pickProfile = (u) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
});

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);

  // On app load, confirm the cookie session is still valid. If it expired or
  // was cleared, drop the stale UI state; otherwise refresh the profile (role
  // changes made by an admin are picked up here).
  useEffect(() => {
    if (!readStoredUser()) return;
    let cancelled = false;

    const checkSession = async () => {
      try {
        const res = await apiFetch("/auth/me");
        if (cancelled) return;
        if (res.status === 401) {
          localStorage.removeItem(STORAGE_KEY);
          setUser(null);
        } else if (res.ok) {
          const fresh = pickProfile(await res.json());
          if (JSON.stringify(fresh) !== localStorage.getItem(STORAGE_KEY)) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
            setUser(fresh);
          }
        }
      } catch {
        // Network error: keep the current UI state and try again next load.
      }
    };

    checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = (userData) => {
    const profile = pickProfile(userData);
    setUser(profile);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
    // Ask the server to clear the httpOnly cookie; the UI does not wait for it.
    apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export { AuthContext, AuthProvider };
