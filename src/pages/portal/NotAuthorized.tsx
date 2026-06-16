import React from "react";
import { useNavigate } from "react-router-dom";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";
import { useAuth } from "../../components/AuthProvider";

export function NotAuthorized() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in-95 duration-500">
      <div className="relative mb-6">
        <div className="absolute inset-0 bg-red-100 rounded-full blur-xl scale-125 opacity-70"></div>
        <div className="relative bg-white border border-red-100 rounded-full p-6 shadow-soft">
          <ShieldAlert className="h-16 w-16 text-red-500 animate-bounce" />
        </div>
      </div>

      <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight sm:text-5xl mb-3">
        Privilege Not Authorized
      </h1>
      
      <p className="text-base text-slate-500 max-w-lg mb-4 leading-relaxed">
        Your current operator account (<span className="font-bold text-slate-700">{user?.email || "unknown"}</span>) with role <span className="font-extrabold text-indigo-600 capitalize">{user?.role || "none"}</span> does not have permissions to access this administrative scope.
      </p>
      
      <p className="text-sm text-slate-400 mb-8 max-w-md">
        This is an internal staff console. Privilege actions are audited immediately. Contact your system integrator if this role is unexpected.
      </p>

      <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center justify-center px-6 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 hover:scale-[1.02] active:scale-95 duration-300 shadow-sm"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Previous Screen
        </button>
        <button
          onClick={logout}
          className="inline-flex items-center justify-center px-6 py-3 rounded-2xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 hover:scale-[1.02] active:scale-95 duration-300 shadow-soft"
        >
          <Lock className="mr-2 h-4 w-4" />
          Sign Out / Rotate Account
        </button>
      </div>
    </div>
  );
}
