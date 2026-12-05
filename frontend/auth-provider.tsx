import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

type AuthState = {
  ready: boolean;
  user: User | null;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    let authEventHandled = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        authEventHandled = true;
        setUser(null);
        setReady(true);
        queryClient.clear();
        void router.invalidate();
        return;
      }

      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        authEventHandled = true;
        setUser(session?.user ?? null);
        setReady(true);
        void router.invalidate();
      }
    });

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!active || authEventHandled) return;
        setUser(error ? null : data.user);
        setReady(true);
      })
      .catch(() => {
        if (!active || authEventHandled) return;
        setUser(null);
        setReady(true);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient, router]);

  return <AuthContext.Provider value={{ ready, user }}>{children}</AuthContext.Provider>;
}

export function useAuthState() {
  const authState = useContext(AuthContext);
  if (!authState) throw new Error("useAuthState must be used inside AuthProvider");
  return authState;
}