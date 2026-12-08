import { createContext, useContext } from "react";
import { authClient } from "../../lib/auth-client.js";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const { data, isPending } = authClient.useSession();
  return (
    <AuthContext.Provider value={{ ready: !isPending, user: data?.user ?? null }}>
      {children}
    </AuthContext.Provider>
  );
}
export function useAuthState() {
  const authState = useContext(AuthContext);
  if (!authState) throw new Error("useAuthState must be used inside AuthProvider");
  return authState;
}
