import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../services/api";
import { enrichUserWithPermissions } from "../lib/permissions.js";
import {
  canAccessRoute as evaluateRouteAccess,
  canViewAdvancedNavigation,
  getEntitlementsForPlan,
  getUserAccessLevel,
  isAdministrator as evaluateAdministrator,
  isExecutiveUser as evaluateExecutiveUser,
  isPlatformAdmin as evaluatePlatformAdmin,
  normalizePlan,
} from "../lib/entitlements.js";

const AuthContext = createContext(null);

const TOKEN_KEY = "vs_token";
const USER_KEY = "vs_user";

export function getStoredToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;

  try {
    return enrichUserWithPermissions(JSON.parse(raw));
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export function setStoredAuth(token, user) {
  if (typeof window === "undefined") return;

  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);

  if (user) localStorage.setItem(USER_KEY, JSON.stringify(enrichUserWithPermissions(user)));
  else localStorage.removeItem(USER_KEY);
}

export function clearStoredAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function normalizeAuthResponse(data = {}) {
  const token = data?.token || "";
  const firm = data?.firm || null;
  const user = data?.user
    ? enrichUserWithPermissions({
        ...data.user,
        firm: data.user?.firm || firm || null,
      })
    : null;

  return { token, user, firm };
}

const EMPTY_ENTITLEMENTS = {
  entitlements: getEntitlementsForPlan("free"),
  limits: {},
  usage: {},
  build: "",
  plan: "free",
};

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(true);
  const [entitlementState, setEntitlementState] = useState(EMPTY_ENTITLEMENTS);

  const tokenRef = useRef(token);
  const entitlementRequest = useRef(0);
  const userScopeRef = useRef(null);
  const loadEntitlements = useCallback(async (activeToken) => {
    if (!activeToken || activeToken !== tokenRef.current) return null;
    const request = ++entitlementRequest.current;
    const isCurrent = () => activeToken === tokenRef.current && request === entitlementRequest.current;

    try {
      const response = await api.get("/entitlements/me", {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      const next = response?.data || null;
      if (!next || next.ok !== true || !["free", "starter", "pro", "enterprise"].includes(next.plan)
        || typeof next.platformAdmin !== "boolean" || !Array.isArray(next.entitlements)
        || !next.entitlements.every(e => typeof e === "string")) {
        throw new Error("Invalid entitlement response");
      }
      if (!isCurrent()) return null;
      setEntitlementState(next);
      return next;
    } catch {
      // Never restore paid capabilities from a cached account or older response.
      if (isCurrent()) setEntitlementState(EMPTY_ENTITLEMENTS);
      return null;
    }
  }, []);

  const applyAuth = useCallback((nextToken, nextUser) => {
    const enrichedUser = nextUser ? enrichUserWithPermissions(nextUser) : null;
    const nextScope = JSON.stringify([enrichedUser?.id, enrichedUser?.firm_id, enrichedUser?.role]);
    if (nextToken !== tokenRef.current || nextScope !== userScopeRef.current) {
      entitlementRequest.current++;
      setEntitlementState(EMPTY_ENTITLEMENTS);
    }
    userScopeRef.current = nextScope;
    tokenRef.current = nextToken || "";
    setToken(nextToken || "");
    setUser(enrichedUser);
    setStoredAuth(nextToken || "", enrichedUser);
  }, []);

  const logout = useCallback(() => {
    tokenRef.current = "";
    userScopeRef.current = null;
    entitlementRequest.current++;
    clearStoredAuth();
    setToken("");
    setUser(null);
    setEntitlementState(EMPTY_ENTITLEMENTS);
  }, []);

  const refreshMe = useCallback(async () => {
    const activeToken = token || getStoredToken();
    if (!activeToken) {
      logout();
      return null;
    }

    const response = await api.get("/auth/me", {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    if (activeToken !== tokenRef.current) return null;
    const me = response?.data || null;
    if (!me) {
      logout();
      return null;
    }

    applyAuth(activeToken, me);
    await loadEntitlements(activeToken, me);
    return enrichUserWithPermissions(me);
  }, [applyAuth, loadEntitlements, logout, token]);

  useEffect(() => {
    let isMounted = true;

    async function bootstrap() {
      const storedToken = getStoredToken();
      const storedUser = getStoredUser();

      if (!storedToken) {
        if (isMounted) setLoading(false);
        return;
      }

      if (storedUser && isMounted) setUser(storedUser);

      try {
        const response = await api.get("/auth/me", {
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        if (!isMounted || storedToken !== tokenRef.current) return;
        const me = response?.data || null;
        if (!me) {
          logout();
          return;
        }

        if (isMounted) {
          applyAuth(storedToken, me);
          await loadEntitlements(storedToken, me);
        }
      } catch (error) {
        console.error("Auth bootstrap failed:", error);
        if (isMounted && storedToken === tokenRef.current) logout();
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      isMounted = false;
    };
  }, [applyAuth, loadEntitlements, logout]);

  const login = useCallback(async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const { token: nextToken, user: nextUser } = normalizeAuthResponse(response?.data || {});
    if (!nextToken || !nextUser) throw new Error("Login response missing token or user.");

    applyAuth(nextToken, nextUser);
    await loadEntitlements(nextToken, nextUser);
    return { token: nextToken, user: nextUser };
  }, [applyAuth, loadEntitlements]);

  const signup = useCallback(async (payload) => {
    const response = await api.post("/auth/signup", payload);
    const { token: nextToken, user: nextUser, firm } = normalizeAuthResponse(response?.data || {});
    if (!nextToken || !nextUser) throw new Error("Signup response missing token or user.");

    const userWithFirm = { ...nextUser, firm: firm || nextUser?.firm || null };
    applyAuth(nextToken, userWithFirm);
    await loadEntitlements(nextToken, userWithFirm);
    return { token: nextToken, user: userWithFirm, firm };
  }, [applyAuth, loadEntitlements]);

  const planTier = normalizePlan(
    entitlementState.plan || "free"
  );
  const entitlementSet = useMemo(
    () => new Set(entitlementState.entitlements || []),
    [entitlementState.entitlements]
  );
  const platformAdmin = evaluatePlatformAdmin(user);
  const administrator = platformAdmin || evaluateAdministrator(user);
  const executiveUser = administrator || evaluateExecutiveUser(user);
  const accessLevel = getUserAccessLevel(user);

  const value = useMemo(() => ({
    token,
    user,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    signup,
    logout,
    refreshMe,
    setUser: (nextUser) => applyAuth(token, nextUser),
    planTier,
    entitlements: entitlementState.entitlements || [],
    entitlementSet,
    limits: entitlementState.limits || {},
    usage: entitlementState.usage || {},
    entitlementBuild: entitlementState.build || "",
    isPlatformAdmin: platformAdmin,
    isAdministrator: administrator,
    isExecutive: executiveUser,
    accessLevel,
    canViewAllPages: canViewAdvancedNavigation(user),
    can: (entitlement) => platformAdmin || entitlementSet.has(entitlement),
    canAccess: (requiredPlan) => {
      const levels = { free: 0, starter: 1, pro: 2, enterprise: 3 };
      return platformAdmin || levels[planTier] >= levels[normalizePlan(requiredPlan)];
    },
    canAccessRoute: (pathname) => evaluateRouteAccess({
      pathname,
      planTier,
      entitlementSet,
      user,
    }),
    refreshEntitlements: () => loadEntitlements(token || getStoredToken(), user),
  }), [
    token,
    user,
    loading,
    login,
    signup,
    logout,
    refreshMe,
    applyAuth,
    planTier,
    entitlementState,
    entitlementSet,
    platformAdmin,
    administrator,
    executiveUser,
    accessLevel,
    loadEntitlements,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}

