// src/context/AuthContext.jsx
import { createContext, useContext, useState, useCallback, useEffect } from "react";
import api from "../services/api";
import { levelFromRoles } from "../utils/roleLevel";
import { rememberLastCompany } from "../utils/lastCompany";
import { canAny } from "../utils/permissions";
import {
  getActiveSession,
  setActiveSession,
  clearActiveSession,
} from "../services/tenantSession";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // React state here is a MIRROR of tenantSession's module-level state,
  // used purely so components re-render when the session changes.
  // The actual source of truth lives in tenantSession.js so that non-React
  // code (like the Axios interceptor) can read it too.
  const [session, setSession] = useState(getActiveSession());

  // Called from Login.jsx's handleSubmit with the mapped session data.
  // Also mirrors token/companyId into localStorage: tenantSession.js is
  // in-memory only, so without this a page reload would wipe the tenant
  // context even though App.jsx still restores the logged-in user from
  // localStorage separately.
  // TODO: replace this localStorage mirroring with a proper hydration
  // step (e.g. a `/me` call) once the backend supports it, instead of
  // trusting values echoed back from the browser.
  const login = useCallback((sessionData) => {
    setActiveSession(sessionData);
    setSession(getActiveSession());

    if (sessionData.token) localStorage.setItem("token", sessionData.token);
    if (sessionData.companyId) localStorage.setItem("companyId", sessionData.companyId);
    // B1 (2026-11-25): la próxima vez, el paso 2 del ingreso la trae resaltada.
    rememberLastCompany(sessionData.email, sessionData.companyId);
  }, []);

  const logout = useCallback(() => {
    clearActiveSession();
    setSession(getActiveSession());

    localStorage.removeItem("token");
    localStorage.removeItem("companyId");
  }, []);

  // IMPLEMENTED (2026-10-28, Multiempresa Fase 2): used to be a cosmetic
  // stub that only mutated local state -- the comment literally said "the
  // day a company switcher exists in AppHeader, it calls this", and that
  // day is now. Calls the real POST /api/v1/session/switch-company (the
  // user is already authenticated here, via the CURRENT token, which is
  // what lets the backend re-validate access and mint a new one scoped to
  // newCompanyId -- see UserSessionController on the backend).
  //
  // newCompanyName is accepted from the caller (AppHeader already has it
  // from its own GET /v1/session/companies fetch) rather than re-derived
  // here, since the backend's AuthResponse shape doesn't include a company
  // display name, only the id.
  //
  // Throws on failure (e.g. NO_ACCESS_TO_COMPANY, if access was revoked
  // mid-session) -- AppHeader is responsible for catching this and showing
  // the user something, rather than this context swallowing it silently.
  const switchCompany = useCallback(async (newCompanyId, newCompanyName) => {
    const response = await api.post("/v1/session/switch-company", {
      companyId: newCompanyId,
    });
    const data = response.data?.data;

    const nextSession = {
      token: data?.token,
      companyId: data?.companyId != null ? String(data.companyId) : String(newCompanyId),
      companyName: newCompanyName ?? null,
      // Roles are per company: the header's role badge must show the NEW
      // company's roles, not the ones from the company we just left.
      roles: Array.isArray(data?.roles) ? data.roles : [],
      role: levelFromRoles(data?.roles),
      // B2 (2026-11-26): the permissions of the NEW company.
      permissions: Array.isArray(data?.permissions) ? data.permissions : undefined,
    };

    setActiveSession(nextSession);
    setSession(getActiveSession());

    if (nextSession.token) localStorage.setItem("token", nextSession.token);
    if (nextSession.companyId) localStorage.setItem("companyId", nextSession.companyId);
    rememberLastCompany(getActiveSession().email, nextSession.companyId);

    // FIX (2026-11-04): roles are per company. AppHeader reloads the page
    // after switching and App.jsx restores "erp_user" from localStorage, so
    // without this the menu kept the PREVIOUS company's level.
    try {
      const savedUser = JSON.parse(localStorage.getItem("erp_user") || "null");
      if (savedUser && Array.isArray(data?.roles)) {
        localStorage.setItem("erp_user", JSON.stringify({
          ...savedUser,
          roles: data.roles,
          level: levelFromRoles(data.roles),
        }));
      }
    } catch {
      // corrupted erp_user: the next login rebuilds it
    }

    return data;
  }, []);

  // B2 (2026-11-26): on load, refresh the session's permissions from the JWT
  // (GET /v1/session/permissions): a reload, or a session opened before
  // permissions were part of the login payload, gets the real ones.
  const hasToken = Boolean(session.token);
  // Plataforma (2026-12-07): the platform session has no company; it only
  // reaches /v1/platform/**, so it must not ask for per-company permissions
  // (that answers 401 and would end the session).
  const isPlatformSession = hasToken && !session.companyId;
  useEffect(() => {
    if (!hasToken || isPlatformSession) return;
    let cancelled = false;
    api.get("/v1/session/permissions")
      .then((res) => {
        const data = res.data?.data;
        if (cancelled || !data) return;
        setActiveSession({
          permissions: Array.isArray(data.permissions) ? data.permissions : [],
          roles: Array.isArray(data.roles) ? data.roles : getActiveSession().roles,
        });
        setSession(getActiveSession());
      })
      .catch(() => {
        // 401 -> api.js already ends the session; otherwise the roles-derived
        // permissions stay (the backend decides anyway).
      });
    return () => { cancelled = true; };
  }, [hasToken, isPlatformSession]);

  /** ¿El usuario tiene alguno de estos permisos en la empresa activa? */
  const can = useCallback((...codes) => canAny(session, ...codes), [session]);

  return (
    <AuthContext.Provider value={{ session, login, logout, switchCompany, can }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook for consuming the current session inside components.
 * Throws early if used outside <AuthProvider> to make misuse obvious
 * instead of silently returning null and failing later on session.xxx.
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an <AuthProvider>");
  }
  return ctx;
}
