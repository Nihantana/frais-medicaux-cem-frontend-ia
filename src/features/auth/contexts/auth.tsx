import { useEffect, useState, type ReactNode } from "react";
import { fetchMe, fetchMyPermissions } from "../services/auth";
import { initializeKeycloak, logoutKeycloak } from "../services/keycloak";
import type { User } from "../../../types/auth";
import { AuthContext } from "./AuthContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const userId = user?.id ?? null;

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

    initializeKeycloak()
      .then(async () => {
        const [data, grantedPermissions] = await Promise.all([
          fetchMe(),
          fetchMyPermissions(),
        ]);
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
        logout: logoutKeycloak,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
