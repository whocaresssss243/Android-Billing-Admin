import React from "react";
import { Outlet, Navigate, NavLink } from "react-router-dom";
import { useAuth } from "../../components/AuthProvider";
import { Loader2, LayoutDashboard, Users, CreditCard, Activity, ShieldAlert, LogOut } from "lucide-react";

export function PortalLayout() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const navItems = [
    { name: "Dashboard", href: "/portal", icon: LayoutDashboard },
    { name: "Tenants", href: "/portal/tenants", icon: Users },
    { name: "Subscriptions", href: "/portal/subscriptions", icon: CreditCard },
    { name: "Audit Logs", href: "/portal/audit", icon: Activity },
  ];

  if (user.role === "superadmin") {
    navItems.push({ name: "Admins", href: "/portal/admins", icon: ShieldAlert });
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* INTERNAL TOOL BANNER */}
      <div className="bg-orange-500 text-white text-xs font-bold tracking-wider py-1.5 px-4 text-center uppercase shadow-sm">
        Internal Tool — Handle Tenant Data Responsibly
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* SIDEBAR */}
        <div className="w-64 bg-white border-r border-slate-200 flex flex-col">
          <div className="h-16 flex items-center px-6 border-b border-slate-100">
            <h1 className="text-xl font-black text-slate-900 tracking-tight">EazePOS</h1>
            <span className="ml-2 text-xs font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">ADMIN</span>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                end={item.href === "/portal"}
                className={({ isActive }) =>
                  `flex items-center px-3 py-2.5 rounded-2xl text-sm font-medium transition-all duration-300 ${
                    isActive
                      ? "bg-orange-50 text-orange-600 font-bold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`
                }
              >
                <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                {item.name}
              </NavLink>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-100">
            <div className="bg-slate-50 rounded-2xl p-4 flex flex-col justify-center">
              <span className="block text-sm font-bold text-slate-900 truncate">
                {user.email || 'Unknown Admin'}
              </span>
              <span className="block text-xs font-medium text-slate-500 capitalize tracking-wide mt-0.5">
                Role: {user.role}
              </span>
              <button
                onClick={logout}
                className="mt-4 flex items-center justify-center w-full px-3 py-2 border border-slate-200 shadow-sm text-sm font-medium rounded-2xl text-slate-700 bg-white hover:bg-slate-50 transition-all duration-300"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out
              </button>
            </div>
          </div>
        </div>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col overflow-y-auto">
          <main className="flex-1 p-8">
            <div className="max-w-7xl mx-auto">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
