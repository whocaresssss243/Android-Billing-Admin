import React, { useState } from "react";
import { signInWithGoogle, signInWithEmail } from "../../lib/firebase/authFuncs"; // We'll create this helper
import { useAuth } from "../../components/AuthProvider";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "../../components/ui/button";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refreshSession } = useAuth();
  const navigate = useNavigate();

  const handleLoginSuccess = async (idToken: string) => {
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      if (response.ok) {
        await refreshSession();
        navigate("/portal");
      } else {
        const data = await response.json().catch(() => null);
        setError(data?.error || "Not authorized. Ensure you are an admin.");
      }
    } catch (err) {
      setError("An error occurred during authentication.");
    } finally {
      setLoading(false);
    }
  };

  const onGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await signInWithGoogle();
      if (idToken) {
        await handleLoginSuccess(idToken);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to sign in with Google.");
      setLoading(false);
    }
  };

  const onEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const idToken = await signInWithEmail(email, password);
      if (idToken) {
        await handleLoginSuccess(idToken);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to sign in. Check your credentials.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-6 text-center text-3xl font-black tracking-tight text-slate-900 font-sans">
          EazePOS Admin
        </h2>
        <p className="mt-2 text-center text-sm text-slate-500">
          Internal staff console. Tenants cannot access this portal.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white/90 backdrop-blur-xl py-8 px-4 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)] rounded-[2.5rem] sm:px-10 border border-slate-100">
          
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <Button 
            className="w-full bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm rounded-2xl h-12"
            onClick={onGoogleSignIn}
            disabled={loading}
          >
            {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
            Sign in with Google
          </Button>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-500 rounded-full">Or continue with email</span>
              </div>
            </div>
          </div>

          <form className="space-y-6 mt-6" onSubmit={onEmailSignIn}>
            <div>
              <label className="block text-sm font-medium text-slate-700">Email address</label>
              <div className="mt-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="appearance-none block w-full px-4 py-3 border border-slate-200 rounded-2xl bg-slate-50 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 sm:text-sm transition-shadow"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Password</label>
              <div className="mt-1">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-4 py-3 border border-slate-200 rounded-2xl bg-slate-50 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 sm:text-sm transition-shadow"
                />
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full bg-orange-500 text-white hover:bg-orange-600 rounded-2xl h-12 hover:scale-[1.02] active:scale-95 transition-all duration-300 shadow-md"
              disabled={loading}
            >
              {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : "Sign in"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
