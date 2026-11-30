import { createContext, useState, useEffect, useCallback, useRef } from "react";
import Cookies from "js-cookie";
import { useQueryClient } from "@tanstack/react-query";
import { SESSION_EXPIRY_DAYS } from "@/shared/api/httpClient";
import { runWithRequestDeduplication } from "@/shared/api/requestDeduplication";

type AuthUser = {
  id: string | null;
  name: string | null;
  email: string | null;
  role: string | null;
  gym_id: string | number | null;
};

type AuthContextValue = {
  isAuthenticated: boolean;
  isReady: boolean;
  user: AuthUser | null;
  login: (response: {
    success?: boolean;
    data?: {
      role?: string | null;
      gym_id?: string | number | null;
    };
  } | null | undefined) => boolean;
  logout: () => Promise<void>;
  isOwner: boolean;
};

export const AuthContext = createContext<AuthContextValue>({
  isAuthenticated: false,
  isReady: false,
  user: null,
  login: () => false,
  logout: async () => {},
  isOwner: false,
});

export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const stored = Cookies.get("user");
    if (stored) {
      try {
        setUser(JSON.parse(stored));
      } catch (error) {
        console.error("Stored user session could not be read", error);
        Cookies.remove("user");
      }
    }

    Cookies.remove("token");
    setIsAuthenticated(Cookies.get("isAuthenticated") === "true");
    setIsReady(true);
  }, []);

  const timeoutRef = useRef(null);
  const INACTIVITY_LIMIT = 30 * 60 * 1000; // 30 minutes to match Access Token lifespan

  const logout = useCallback(async () => {
    try {
      await runWithRequestDeduplication(
        { path: "/auth/logout", method: "POST" },
        () => fetch("/api/auth/logout", {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }),
      );
    } catch (err) {
      console.error("Logout request failed", err);
    } finally {
      queryClient.removeQueries();
      Cookies.remove("isAuthenticated");
      Cookies.remove("user");
      Cookies.remove("token");

      setUser(null);
      setIsAuthenticated(false);

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    }
  }, [queryClient]);

  const resetInactivityTimer = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (isAuthenticated) {
      timeoutRef.current = setTimeout(() => {
        console.log("Session expired due to inactivity");
        logout();
      }, INACTIVITY_LIMIT);
    }
  }, [isAuthenticated, logout]);

  useEffect(() => {
    if (isAuthenticated) {
      const events = [
        "mousedown",
        "mousemove",
        "keypress",
        "scroll",
        "touchstart",
      ];
      events.forEach((event) =>
        document.addEventListener(event, resetInactivityTimer),
      );
      resetInactivityTimer();

      return () => {
        events.forEach((event) =>
          document.removeEventListener(event, resetInactivityTimer),
        );
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      };
    }
  }, [isAuthenticated, resetInactivityTimer]);

  const login = (response) => {
    if (!response) {
      return false;
    }

    const expiry = SESSION_EXPIRY_DAYS;

    // ← CHANGED: الـ backend بيرجّع الـ role والـ gym_id مباشرة في data،
    // مفيش user object. فبنبني الـ user object من الـ data.
    const role = response?.data?.role;
    const gymId = response?.data?.gym_id;

    if (!response?.success) {
      return false;
    }

    const userData = {
      id: null, // ← CHANGED: الباك إند مش بيرجّعه
      name: null, // ← CHANGED: الباك إند مش بيرجّعه
      email: null, // ← CHANGED: الباك إند مش بيرجّعه
      role: role || null,
      gym_id: gymId || null,
    };

    Cookies.set("user", JSON.stringify(userData), { expires: expiry });
    Cookies.set("isAuthenticated", "true", { expires: expiry });

    setUser(userData);
    setIsAuthenticated(true);

    return true;
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isReady,
        user,
        login,
        logout,
        isOwner: user?.role === "owner",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
