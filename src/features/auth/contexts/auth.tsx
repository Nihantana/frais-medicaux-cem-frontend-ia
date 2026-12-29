import { useEffect, useState, type ReactNode } from "react";
import { changePassword as changePasswordRequest, fetchMe, fetchMyPermissions, login as loginRequest } from "../services/auth";
import { logout, restoreAccessToken, setAccessToken } from "../services/session";
import { setUnauthorizedHandler } from "../../../services/api";
import type { User } from "../../../types/auth";
import { AuthContext } from "./AuthContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const userId = user?.id ?? null;

  async function login(email: string, password: string): Promise<void> {
    const response = await loginRequest(email, password);
    setAccessToken(response.accessToken);
    setUser(response.user);
    setPermissions(response.user.mustChangePassword ? [] : await fetchMyPermissions());
    setError(null);
  }

  async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await changePasswordRequest(currentPassword, newPassword);
    setUser((current) => current === null ? current : { ...current, mustChangePassword: false });
    setPermissions(await fetchMyPermissions());
  }

  async function logoutUser(): Promise<void> {
    await logout();
    setUser(null);
    setPermissions([]);
    setError(null);
  }

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void logoutUser();
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  async function refreshUser(): Promise<void> {
    const [nextUser, nextPermissions] = await Promise.all([
      fetchMe(),
      fetchMyPermissions(),
    ]);
    setUser(nextUser);
    setPermissions(nextPermissions);
  }

  function setTheme(nextTheme: "light" | "dark"): void {
    setThemeState(nextTheme);
    if (user !== null) {
      localStorage.setItem(`theme:${user.id}`, nextTheme);
    }
  }

  useEffect(() => {
    let cancelled = false;

    const token = restoreAccessToken();
    if (token === null) {
      setLoading(false);
      return () => { cancelled = true; };
    }

    Promise.resolve()
      .then(async () => {
        const data = await fetchMe();
        const grantedPermissions = data.mustChangePassword ? [] : await fetchMyPermissions();
        return { data, grantedPermissions };
      })
      .then(({ data, grantedPermissions }) => {
        if (!cancelled) {
          setThemeState(
            localStorage.getItem(`theme:${data.id}`) === "dark"
              ? "dark"
              : "light",
          );
          setUser(data);
          setPermissions(grantedPermissions);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setUser(null);
          setPermissions([]);
          setAccessToken(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "Impossible de charger l'utilisateur connecté.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    if (userId === null) return;

    let active = true;
    const refreshPermissions = async () => {
      try {
        const nextPermissions = await fetchMyPermissions();
        if (active) {
          setPermissions(nextPermissions);
          setError(null);
        }
      } catch (cause: unknown) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Impossible d'actualiser les permissions.",
          );
        }
      }
    };
    const intervalle = window.setInterval(
      () => void refreshPermissions(),
      60_000,
    );

    return () => {
      active = false;
      window.clearInterval(intervalle);
    };
  }, [userId]);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.roles[0] ?? null,
        permissions,
        hasPermission: (permission: string) =>
          permissions.includes(permission),
        loading,
        error,
        theme,
        setTheme,
        refreshUser,
        logout: logoutUser,
        login,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
