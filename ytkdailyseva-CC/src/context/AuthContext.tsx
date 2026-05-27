import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { apiGet, apiPost, getAuthToken, setAuthToken, usernameToEmail } from "@/lib/api";
import { setSessionInvalidHandler } from "@/lib/session";
import { toast } from "sonner";

export type AppRole = "admin" | "user" | "sub_user";

export interface AuthUser {
  id: string;
  email: string;
}

interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  parent_user_id: string | null;
  login_enabled: boolean | number;
}

interface AuthCtx {
  user: AuthUser | null;
  profile: Profile | null;
  roles: AppRole[];
  loading: boolean;
  signIn: (username: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be inside AuthProvider");
  return c;
};

export { usernameToEmail };

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const applySession = (data: {
    user: AuthUser;
    profile: Profile;
    roles: AppRole[];
    token?: string;
  }) => {
    if (data.token) setAuthToken(data.token);
    setUser(data.user);
    setProfile({
      ...data.profile,
      login_enabled: Boolean(data.profile.login_enabled),
    });
    setRoles(data.roles ?? []);
  };

  const clearSession = () => {
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
  };

  const refresh = async () => {
    if (!getAuthToken()) {
      clearSession();
      return;
    }
    try {
      const res = await apiGet<{
        ok: boolean;
        user: AuthUser;
        profile: Profile;
        roles: AppRole[];
      }>("auth/me.php");
      applySession({ user: res.user, profile: res.profile, roles: res.roles });
    } catch {
      clearSession();
    }
  };

  useEffect(() => {
    setSessionInvalidHandler((message) => {
      clearSession();
      toast.error(message === "Invalid session" ? "Session expired — please sign in again." : message);
    });
    return () => setSessionInvalidHandler(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      if (!getAuthToken()) {
        setLoading(false);
        return;
      }
      await refresh();
      setLoading(false);
    })();
  }, []);

  const signIn = async (username: string, password: string) => {
    try {
      const res = await apiPost<{
        ok: boolean;
        token: string;
        user: AuthUser;
        profile: Profile;
        roles: AppRole[];
        error?: string;
      }>("auth/login.php", { username, password });
      applySession(res);
      return {};
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Login failed";
      return { error: msg };
    }
  };

  const signOut = async () => {
    try {
      await apiPost("auth/logout.php");
    } catch {
      /* ignore */
    }
    clearSession();
  };

  return (
    <Ctx.Provider value={{ user, profile, roles, loading, signIn, signOut, refresh }}>
      {children}
    </Ctx.Provider>
  );
};
