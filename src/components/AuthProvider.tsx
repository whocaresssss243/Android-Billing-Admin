import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { AdminUser } from "../lib/types";

// Note: Re-defining AdminSession interface to avoid circular deps if needed, 
// but we can just use the definition from types or here.
export interface ClientSession {
  uid: string;
  email: string | undefined;
  role: "superadmin" | "support" | "analyst";
  admin: boolean;
}

interface AuthContextType {
  user: ClientSession | null;
  loading: boolean;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ClientSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = async () => {
    try {
      const response = await fetch("/api/me");
      if (response.ok) {
        const session = await response.json();
        setUser(session);
      } else {
        setUser(null);
      }
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      // First hit our endpoint to clear the cookie
      await fetch("/api/logout", { method: "POST" });
      
      // Also clear Firebase Web Auth just in case
      try {
        const { clientAuth } = await import("../lib/firebase/client");
        await clientAuth.signOut();
      } catch (err) {
        // Ignore if clientAuth isn't initialized yet
      }

      setUser(null);
    } catch (error) {
      console.error("Failed to logout", error);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
