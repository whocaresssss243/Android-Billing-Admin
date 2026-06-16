import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { PageHeader, Badge, DateText, CurrencyText, LoadingState, ErrorState, StatCard, AppTable, ConfirmDialog, EmptyState } from "../../components/shared";
import { ArrowLeft, UserX, UserCheck, Key, ShieldAlert, FileEdit, Download } from "lucide-react";
import { useAuth } from "../../components/AuthProvider";

export function TenantDetail() {
  const { uid } = useParams();
  const { user } = useAuth();
  const [tenant, setTenant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  // Tab Data States
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  
  const [actionLoading, setActionLoading] = useState(false);
  const [dialogState, setDialogState] = useState<{ isOpen: boolean; type: string; title: string; desc: string }>({ isOpen: false, type: "", title: "", desc: "" });

  const [viewAsTenantData, setViewAsTenantData] = useState<any>(null);

  // Billing tab states
  const [plans, setPlans] = useState<any[]>([]);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState("");
  const [editPlanId, setEditPlanId] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editTrialEndsAt, setEditTrialEndsAt] = useState("");
  const [editPeriodEnd, setEditPeriodEnd] = useState("");

  const fetchPlans = async () => {
    try {
      const resp = await fetch("/api/admin/plans");
      const json = await resp.json();
      if (json.data) setPlans(json.data);
    } catch (e) {
      console.error("Failed to fetch plans", e);
    }
  };

  useEffect(() => {
    if (activeTab === "billing" && tenant) {
      if (plans.length === 0) {
        fetchPlans();
      }
      const sub = tenant.subscription || {};
      setEditPlanId(sub.planId || "free");
      setEditStatus(sub.status || "trialing");
      
      const trialEnd = sub.trialEndsAt 
        ? new Date(sub.trialEndsAt).toISOString().split('T')[0] 
        : "";
      setEditTrialEndsAt(trialEnd);

      const periodEnd = sub.currentPeriodEnd 
        ? new Date(sub.currentPeriodEnd).toISOString().split('T')[0] 
        : "";
      setEditPeriodEnd(periodEnd);
    }
  }, [activeTab, tenant]);

  const handleSaveSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingLoading(true);
    setBillingError("");
    try {
      const trialMs = editTrialEndsAt ? new Date(editTrialEndsAt + "T00:00:00").getTime() : null;
      const periodMs = editPeriodEnd ? new Date(editPeriodEnd + "T00:00:00").getTime() : null;

      const body = {
        planId: editPlanId,
        status: editStatus,
        trialEndsAt: trialMs,
        currentPeriodEnd: periodMs
      };

      const resp = await fetch(`/api/admin/subscriptions/${uid}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const json = await resp.json();
      if (json.error) {
        setBillingError(json.error);
      } else {
        alert("Subscription and user entitlements updated successfully!");
        fetchTenant(); // reload tenant data
      }
    } catch (err: any) {
      setBillingError(err.message || "Failed to save subscription");
    } finally {
      setBillingLoading(false);
    }
  };

  const fetchTenant = async () => {
    setLoading(true);
    try {
      const resp = await fetch(`/api/admin/tenants/${uid}`);
      const json = await resp.json();
      if (json.data) setTenant(json.data);
      else setError(json.error || "Failed to load tenant");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchTabData = async (tab: string) => {
    try {
      if (tab === "products" && products.length === 0) {
        const r = await fetch(`/api/admin/tenants/${uid}/products`);
        const json = await r.json();
        if (json.data) setProducts(json.data);
      } else if (tab === "orders" && orders.length === 0) {
        const r = await fetch(`/api/admin/tenants/${uid}/orders`);
        const json = await r.json();
        if (json.data) setOrders(json.data.orders);
      } else if (tab === "expenses" && expenses.length === 0) {
        const r = await fetch(`/api/admin/tenants/${uid}/expenses`);
        const json = await r.json();
        if (json.data) setExpenses(json.data.expenses);
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (uid) fetchTenant();
  }, [uid]);

  useEffect(() => {
    if (tenant && activeTab !== "overview") fetchTabData(activeTab);
  }, [activeTab, tenant]);

  const openDialog = (type: string, title: string, desc: string) => {
    setDialogState({ isOpen: true, type, title, desc });
  };

  const handleAction = async () => {
    setActionLoading(true);
    let categoryInput: string | null = null;
    let notesInput: string | null = null;

    if (dialogState.type === "edit-category") {
      categoryInput = prompt("Enter new category:", tenant.category || "");
      if (categoryInput === null) {
        setActionLoading(false);
        setDialogState({ isOpen: false, type: "", title: "", desc: "" });
        return;
      }
    } else if (dialogState.type === "edit-notes") {
      notesInput = prompt("Enter new internal notes:", tenant.adminContext?.notes || "");
      if (notesInput === null) {
        setActionLoading(false);
        setDialogState({ isOpen: false, type: "", title: "", desc: "" });
        return;
      }
    }

    try {
      let endpoint = "";
      let body: any = { uid };

      if (dialogState.type === "reset-password") {
        endpoint = "/api/admin/support/reset-password";
        body.email = tenant.email;
      }
      else if (dialogState.type === "disable-auth") {
        endpoint = "/api/admin/support/toggle-auth";
        body.disable = true;
      }
      else if (dialogState.type === "enable-auth") {
        endpoint = "/api/admin/support/toggle-auth";
        body.disable = false;
      }
      else if (dialogState.type === "delete-tenant") {
        endpoint = "/api/admin/support/delete-tenant";
      }
      else if (dialogState.type === "edit-category") {
        endpoint = "/api/admin/support/edit-category";
        body.category = categoryInput;
      }
      else if (dialogState.type === "edit-notes") {
        endpoint = "/api/admin/support/edit-notes";
        body.notes = notesInput;
        body.isFlagged = window.confirm("Flag this tenant for review?");
      }
      else if (dialogState.type === "view-tenant") {
        endpoint = "/api/admin/support/audit-view";
      }

      if (endpoint) {
        const resp = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
        });
        const json = await resp.json();
        if (json.error) alert(json.error);
        else {
          if (dialogState.type === "view-tenant") {
            setViewAsTenantData(json.data);
          } else {
            alert(json.data.message);
            fetchTenant(); // reload data
          }
        }
      }
    } catch (e) {
      alert("Action failed");
    } finally {
      setActionLoading(false);
      setDialogState({ isOpen: false, type: "", title: "", desc: "" });
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  if (!tenant) return <ErrorState message="Not found" />;

  const isSupport = user?.role === "support" || user?.role === "superadmin";
  const isSuperadmin = user?.role === "superadmin";

  const tabs = ["overview", "billing", "products", "orders", "expenses", "inventory"];

  const handleExport = async (format: string, type: string) => {
    try {
      const resp = await fetch("/api/admin/support/export-tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, format, type })
      });
      if (resp.headers.get("content-type")?.includes("application/json")) {
        const json = await resp.json();
        if (json.error) { alert(json.error); return; }
      }
      
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `export-${uid}-${type}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert("Failed to export");
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-6">
        <Link to="/portal/tenants" className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Tenants
        </Link>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 mb-8">
        <div className="flex-1">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">{tenant.email || tenant.phone || "Unnamed Tenant"}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Badge status={tenant.auth?.disabled ? "VOIDED" : "ACTIVE"}>{tenant.auth?.disabled ? "DISABLED" : "ACTIVE"}</Badge>
            <Badge className="bg-indigo-100 text-indigo-800">{tenant.category || "Uncategorized"}</Badge>
            {isSupport && (
              <button onClick={() => openDialog("edit-category", "Edit Category", "Warning: Modifying category may change the user's available app screens.")} className="text-xs text-indigo-600 hover:text-indigo-800 underline">
                Edit
              </button>
            )}
            <span className="text-sm text-slate-500 font-mono bg-slate-100 px-2 py-1 rounded-md">{tenant.uid}</span>
          </div>
        </div>
        
        {isSupport && (
          <div className="flex flex-wrap items-center gap-3">
            <button 
              onClick={() => openDialog("view-tenant", "View As Tenant (Read-Only)", "This will fetch all raw tenant data via Admin SDK for debugging. This action is audited.")}
              className="inline-flex items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm hover:bg-indigo-100 transition-colors duration-300"
            >
              View as Tenant
            </button>
            <button 
              onClick={() => handleExport('json', 'full')}
              className="inline-flex items-center justify-center rounded-2xl bg-white border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors duration-300"
            >
               Export Snapshot (JSON)
            </button>
            <button 
              onClick={() => openDialog("reset-password", "Send Password Reset Link", `This will email a password reset link to ${tenant.email}.`)}
              disabled={!tenant.email}
              className="inline-flex items-center justify-center rounded-2xl bg-white border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors duration-300 disabled:opacity-50"
            >
              <Key className="w-4 h-4 mr-2 text-slate-400" /> Reset Pwd
            </button>
            {tenant.auth?.disabled ? (
              <button 
                onClick={() => openDialog("enable-auth", "Enable Authentication", "This will allow the tenant to log in again.")}
                className="inline-flex items-center justify-center rounded-2xl bg-white border border-slate-200 px-4 py-2 text-sm font-medium text-green-700 shadow-sm hover:bg-green-50 transition-colors duration-300"
              >
                <UserCheck className="w-4 h-4 mr-2" /> Enable
              </button>
            ) : (
              <button 
                onClick={() => openDialog("disable-auth", "Disable Authentication", "This will block the tenant from logging in. Active tokens will expire.")}
                className="inline-flex items-center justify-center rounded-2xl bg-white border border-slate-200 px-4 py-2 text-sm font-medium text-red-700 shadow-sm hover:bg-red-50 transition-colors duration-300"
              >
                <UserX className="w-4 h-4 mr-2" /> Disable
              </button>
            )}
            
            {isSuperadmin && (
              <button 
                onClick={() => openDialog("delete-tenant", "Delete Tenant (Tombstone)", "This tombsones the account and disables auth. It is destructive.")}
                className="inline-flex items-center justify-center rounded-2xl bg-red-50 border border-red-200 px-4 py-2 text-sm font-medium text-red-700 shadow-sm hover:bg-red-100 transition-colors duration-300"
              >
                <ShieldAlert className="w-4 h-4 mr-2" /> Delete
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 mb-8">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab
                  ? "border-orange-500 text-orange-600"
                  : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === "billing" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* CURRENT STATUS CARD */}
            <div className="lg:col-span-1 bg-white border border-slate-100 rounded-[2rem] p-6 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)] flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Current Subscription</h3>
                <div className="space-y-4">
                  <div>
                    <span className="text-xs text-slate-400 block font-bold uppercase tracking-wide">Plan</span>
                    <span className="text-xl font-bold font-sans text-slate-900 tracking-tight block mt-0.5">
                      {plans.find(p => p.id === (tenant.subscription?.planId || "free"))?.name || "Trial / Free Tier"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block font-bold uppercase tracking-wide">Monthly Fee</span>
                    <span className="text-sm font-medium text-slate-600 font-mono block mt-0.5">
                      <CurrencyText amount={plans.find(p => p.id === (tenant.subscription?.planId || "free"))?.priceMonthly || 0} />
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block font-bold uppercase tracking-wide">Status</span>
                    <div className="mt-1">
                      <Badge status={tenant.subscription?.status === "active" ? "ACTIVE" : tenant.subscription?.status === "trialing" ? "COMPLETED" : tenant.subscription?.status === "past_due" ? "FLAGGED" : "VOIDED"}>
                        {tenant.subscription?.status || "trialing"}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block font-bold uppercase tracking-wide">Trial End Date</span>
                    <span className="text-sm text-slate-900 font-medium block mt-0.5">
                      <DateText epochMs={tenant.subscription?.trialEndsAt} fallback="No trial" />
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block font-bold uppercase tracking-wide">Current Period End</span>
                    <span className="text-sm text-slate-900 font-medium block mt-0.5">
                      <DateText epochMs={tenant.subscription?.currentPeriodEnd} fallback="No expiration set" />
                    </span>
                  </div>
                </div>
              </div>

              {/* EFFECTIVE ENTITLEMENTS LIST */}
              <div className="border-t border-slate-100 mt-6 pt-4">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Effective Features Gated</h4>
                <p className="text-[11px] text-slate-400 mb-3 italic leading-normal">
                  Note: The Android client reads from Firestore <b>users/{uid}.entitlements</b> before rendering.
                </p>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-dashed border-slate-100">
                    <span className="text-slate-500 font-medium">Max Products Allowed:</span>
                    <span className="font-bold text-slate-900">{tenant.subscription?.features?.maxProducts ?? 20}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-dashed border-slate-100">
                    <span className="text-slate-500 font-medium">Cloud Backup Status:</span>
                    <span className={`font-bold ${tenant.subscription?.features?.cloudBackup ? "text-green-600" : "text-slate-400"}`}>
                      {tenant.subscription?.features?.cloudBackup ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-dashed border-slate-100">
                    <span className="text-slate-500 font-medium">Voice AI Module:</span>
                    <span className={`font-bold ${tenant.subscription?.features?.voiceAI ? "text-green-600" : "text-slate-400"}`}>
                      {tenant.subscription?.features?.voiceAI ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-slate-500 font-medium">Appointments/Bookings:</span>
                    <span className={`font-bold ${tenant.subscription?.features?.appointments ? "text-green-600" : "text-slate-400"}`}>
                      {tenant.subscription?.features?.appointments ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* SUBSCRIPTION SETTINGS EDITOR */}
            <div className="lg:col-span-2 bg-white border border-slate-100 rounded-[2rem] p-6 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)]">
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Subscription Settings</h3>
              
              {!isSuperadmin && (
                <div className="mb-4 bg-amber-50 rounded-2xl p-4 text-xs font-medium text-amber-800 flex items-center">
                  <ShieldAlert className="w-4 h-4 mr-2 text-amber-600 flex-shrink-0" />
                  <span>Support and analyst roles are read-only. Only Superadmins can change plan type, pricing, or status.</span>
                </div>
              )}

              <form onSubmit={handleSaveSubscription} className="space-y-4">
                <div>
                  <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Plan Association</label>
                  <select 
                    value={editPlanId}
                    onChange={(e) => setEditPlanId(e.target.value)}
                    disabled={!isSuperadmin || billingLoading}
                    className="w-full bg-slate-50 hover:bg-slate-100 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:opacity-60 transition duration-200"
                  >
                    <option value="free">Free / Trial Version</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.currency} {p.priceMonthly}/mo)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Status</label>
                  <select 
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    disabled={!isSuperadmin || billingLoading}
                    className="w-full bg-slate-50 hover:bg-slate-100 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:opacity-60 transition duration-200"
                  >
                    <option value="trialing">Trialing</option>
                    <option value="active">Active (Paid)</option>
                    <option value="past_due">Past Due (Delinquent)</option>
                    <option value="canceled">Canceled</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Start/Extend Trial Ends At</label>
                    <input 
                      type="date"
                      value={editTrialEndsAt}
                      onChange={(e) => setEditTrialEndsAt(e.target.value)}
                      disabled={!isSuperadmin || billingLoading}
                      className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:opacity-60 transition duration-200"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Current Period End</label>
                    <input 
                      type="date"
                      value={editPeriodEnd}
                      onChange={(e) => setEditPeriodEnd(e.target.value)}
                      disabled={!isSuperadmin || billingLoading}
                      className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:opacity-60 transition duration-200"
                    />
                  </div>
                </div>

                {billingError && (
                  <div className="bg-red-50 text-red-650 text-xs font-bold rounded-2xl p-4 border border-red-100">
                    {billingError}
                  </div>
                )}

                {isSuperadmin && (
                  <div className="pt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={billingLoading}
                      className="inline-flex items-center justify-center rounded-2xl bg-[#F97316] px-6 py-3 text-sm font-bold text-white shadow-md hover:scale-[1.02] active:scale-95 duration-300 disabled:opacity-60 disabled:hover:scale-100 cursor-pointer"
                    >
                      {billingLoading ? "Saving Updates..." : "Save Subscription"}
                    </button>
                  </div>
                )}
              </form>
            </div>
            
          </div>
        </div>
      )}

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white/90 backdrop-blur-xl border border-slate-100 rounded-[2.5rem] p-6 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)]">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Account Metadata</h3>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-slate-500">Created At</dt>
                <dd className="font-medium text-slate-900 mt-1"><DateText epochMs={tenant.createdAt} /></dd>
              </div>
              <div>
                <dt className="text-slate-500">Last Sign In</dt>
                <dd className="font-medium text-slate-900 mt-1"><DateText fallback="Never" epochMs={tenant.auth?.lastSignInTime ? new Date(tenant.auth.lastSignInTime).getTime() : undefined} /></dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-medium text-slate-900 mt-1">{tenant.phone || "-"}</dd>
              </div>
            </dl>
          </div>
          
          <div className="bg-white/90 backdrop-blur-xl border border-slate-100 rounded-[2.5rem] p-6 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)]">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Internal Notes</h3>
              {isSupport && (
                <button onClick={() => openDialog("edit-notes", "Edit Notes", "Internal notes for support and operations.")} className="text-indigo-600 hover:text-indigo-800">
                  <FileEdit className="w-4 h-4" />
                </button>
              )}
            </div>
            {tenant.adminContext?.notes ? (
              <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-2xl">{tenant.adminContext.notes}</p>
            ) : (
              <p className="text-sm text-slate-400 italic">No notes.</p>
            )}
            
            {tenant.adminContext?.isFlagged && (
              <div className="mt-4 flex items-center text-sm font-bold text-red-600 bg-red-50 p-2 rounded-xl">
                <ShieldAlert className="w-4 h-4 mr-2" /> FLAGGED FOR REVIEW
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "products" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => handleExport('csv', 'products')} className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-orange-600 transition-colors">
              <Download className="w-4 h-4 mr-2" /> Export CSV
            </button>
          </div>
          <AppTable 
            columns={[
              { accessorKey: "name", header: "Name", cell: (info: any) => <span className={info.row.original.isDeleted ? "text-slate-400 line-through" : "font-medium"}>{info.getValue() || "Unnamed"} {info.row.original.isFavorite && "⭐"}</span> }, 
              { accessorKey: "sku", header: "SKU", cell: (info: any) => <span className="font-mono text-xs">{info.getValue() || "-"}</span> },
              { accessorKey: "category", header: "Category" },
              { accessorKey: "price", header: "Price", cell: (info: any) => <CurrencyText amount={info.getValue() as number} /> },
              { accessorKey: "stock", header: "Stock", cell: (info: any) => {
                const stock = info.getValue() as number | undefined;
                const minStock = info.row.original.minStock as number | undefined;
                if (stock === undefined) return "-";
                const isLow = minStock !== undefined && stock <= minStock;
                return <span className={isLow ? "text-red-600 font-bold" : ""}>{stock} {info.row.original.unit || ""}</span>;
              }},
              { accessorKey: "isDeleted", header: "Status", cell: (info: any) => <Badge status={info.getValue() ? "VOIDED" : "ACTIVE"}>{info.getValue() ? "Deleted" : "Active"}</Badge> }
            ]} 
            data={products} 
          />
        </div>
      )}
      {activeTab === "orders" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <div className="flex gap-6">
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Total Orders</p>
                <p className="font-bold text-lg">{orders.length}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Gross Sales</p>
                <p className="font-bold text-lg"><CurrencyText amount={orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0)} /></p>
              </div>
            </div>
            <button onClick={() => handleExport('csv', 'orders')} className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-orange-600 transition-colors">
              <Download className="w-4 h-4 mr-2" /> Export CSV
            </button>
          </div>
          <div className="text-sm bg-amber-50 text-amber-800 p-3 rounded-xl border border-amber-200">
            Note: Order line items are not currently synced to the cloud globally. These records reflect header summaries only.
          </div>
          <AppTable 
            columns={[
              { accessorKey: "displayId", header: "Order #", cell: (info: any) => <span className="font-mono text-xs">{info.getValue() || info.row.original.id.substring(0,8)}</span> }, 
              { accessorKey: "createdAt", header: "Date", cell: (info: any) => <DateText epochMs={info.getValue() as number} /> },
              { accessorKey: "status", header: "Status", cell: (info: any) => <Badge status={info.getValue() as string} /> },
              { accessorKey: "paymentMethod", header: "Payment" },
              { accessorKey: "totalAmount", header: "Total", cell: (info: any) => <CurrencyText amount={info.getValue() as number} /> },
              { accessorKey: "customerName", header: "Customer", cell: (info: any) => <span>{info.getValue() || "-"}</span>}
            ]} 
            data={orders} 
          />
        </div>
      )}
       {activeTab === "expenses" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <div>
               <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Total Expenses</p>
               <p className="font-bold text-lg"><CurrencyText amount={expenses.reduce((sum, e) => sum + (e.amount || 0), 0)} /></p>
            </div>
             <button onClick={() => handleExport('csv', 'expenses')} className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-orange-600 transition-colors">
              <Download className="w-4 h-4 mr-2" /> Export CSV
            </button>
          </div>
          <AppTable 
            columns={[
              { accessorKey: "createdAt", header: "Date", cell: (info: any) => <DateText epochMs={info.getValue() as number} /> },
              { accessorKey: "category", header: "Category", cell: (info: any) => <Badge status="ACTIVE" className="bg-slate-200 text-slate-800">{info.getValue() || "General"}</Badge> }, 
              { accessorKey: "title", header: "Title", cell: (info: any) => <span className="font-medium">{info.getValue() || "-"}</span> },
              { accessorKey: "amount", header: "Amount", cell: (info: any) => <CurrencyText amount={info.getValue() as number} /> }, 
              { accessorKey: "note", header: "Note" }
            ]} 
            data={expenses} 
          />
        </div>
      )}

      {activeTab === "inventory" && (
        <div className="space-y-6">
           <EmptyState 
              title="Inventory Ledger Not Synced" 
              description="The detailed inventory ledger and history are maintained locally on the Android device and are not yet fully synced to the cloud backend. Only product definitions are visible below."
           />
           <div>
             <h3 className="text-lg font-bold text-slate-900 mb-4 tracking-tight">Derived Low Stock Products</h3>
             <AppTable 
               columns={[
                 { accessorKey: "name", header: "Name" },
                 { accessorKey: "stock", header: "Current Stock", cell: (info: any) => <span className="text-red-600 font-bold">{info.getValue() ?? "-"}</span> },
                 { accessorKey: "minStock", header: "Minimum Required", cell: (info: any) => <span>{info.getValue() ?? "-"}</span> }
               ]}
               data={products.filter(p => !p.isDeleted && p.trackStock && p.minStock !== undefined && p.stock !== undefined && p.stock <= p.minStock)}
             />
           </div>
        </div>
      )}

      <ConfirmDialog 
        isOpen={dialogState.isOpen}
        title={dialogState.title}
        description={dialogState.desc}
        onConfirm={handleAction}
        onCancel={() => setDialogState({ isOpen: false, type: "", title: "", desc: "" })}
        loading={actionLoading}
        destructive={dialogState.type.includes("delete") || dialogState.type.includes("disable")}
      />

      {viewAsTenantData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-[2rem]">
              <h2 className="text-lg font-bold text-slate-900">View as Tenant Data (Audit Logged)</h2>
              <button className="text-slate-500 hover:text-slate-800" onClick={() => setViewAsTenantData(null)}>Close</button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 font-mono text-xs bg-slate-900 text-green-400">
              <pre>{JSON.stringify(viewAsTenantData, null, 2)}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
