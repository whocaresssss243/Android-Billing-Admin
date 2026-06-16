import React, { useEffect, useState } from "react";
import { 
  PageHeader, 
  StatCard, 
  Badge, 
  CurrencyText, 
  DateText, 
  AppTable 
} from "../../components/shared";
import { 
  CreditCard, 
  Clock, 
  AlertOctagon, 
  FileEdit, 
  Plus, 
  ShieldAlert, 
  Check, 
  X,
  Sparkles,
  Database,
  CalendarDays,
  Smartphone
} from "lucide-react";
import { useAuth } from "../../components/AuthProvider";

interface FeatureMap {
  maxProducts: number;
  cloudBackup: boolean;
  voiceAI: boolean;
  appointments: boolean;
}

interface Plan {
  id: string;
  name: string;
  priceMonthly: number;
  currency: string;
  features: FeatureMap;
  isActive: boolean;
}

interface TenantSubscription {
  uid: string;
  email: string;
  phone: string;
  category?: string;
  createdAt?: number;
  subscription: {
    planId: string;
    planName: string;
    priceMonthly: number;
    currency: string;
    status: string;
    trialEndsAt: number | null;
    currentPeriodEnd: number | null;
  };
}

export function Subscriptions() {
  const { user } = useAuth();
  const isSuperadmin = user?.role === "superadmin";
  const isAnalyst = user?.role === "analyst";

  // Page States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeSubTab, setActiveSubTab] = useState<"tenants" | "plans">("tenants");
  
  // Dashboard Data
  const [kpis, setKpis] = useState({
    mrr: 0,
    trialsEnding7Days: 0,
    pastDueCount: 0,
    churnCount: 0
  });
  const [tenants, setTenants] = useState<TenantSubscription[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Plan Form / Dialog States
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planEditingId, setPlanEditingId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    priceMonthly: 0,
    currency: "INR",
    maxProducts: 100,
    cloudBackup: false,
    voiceAI: false,
    appointments: false,
    isActive: true
  });
  const [planSubmitting, setPlanSubmitting] = useState(false);
  const [planError, setPlanError] = useState("");

  // Tenant Subscription Form / Dialog States
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [subEditingTenantId, setSubEditingTenantId] = useState<string | null>(null);
  const [subEditingTenantEmail, setSubEditingTenantEmail] = useState("");
  const [subForm, setSubForm] = useState({
    planId: "free",
    status: "trialing",
    trialEndsAt: "",
    currentPeriodEnd: ""
  });
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subError, setSubError] = useState("");

  // Fetch all billing data
  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");
    try {
      const resp = await fetch("/api/admin/billing/dashboard");
      const json = await resp.json();
      if (json.data) {
        setKpis(json.data.kpis);
        setTenants(json.data.tenants);
        setPlans(json.data.plans);
      } else {
        setError(json.error || "Failed to load subscription dashboard data");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Filter Tenants
  const filteredTenants = tenants.filter(t => {
    const term = searchQuery.toLowerCase();
    return (
      t.email.toLowerCase().includes(term) ||
      t.phone.toLowerCase().includes(term) ||
      t.uid.toLowerCase().includes(term) ||
      t.subscription.planName.toLowerCase().includes(term)
    );
  });

  // Handle Plan Submit (Create/Update)
  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperadmin) {
      setPlanError("Action forbidden: Support and operations cannot manage plans.");
      return;
    }
    setPlanSubmitting(true);
    setPlanError("");

    const body = {
      name: planForm.name,
      priceMonthly: Number(planForm.priceMonthly),
      currency: planForm.currency,
      features: {
        maxProducts: Number(planForm.maxProducts),
        cloudBackup: planForm.cloudBackup,
        voiceAI: planForm.voiceAI,
        appointments: planForm.appointments
      },
      isActive: planForm.isActive
    };

    try {
      const url = planEditingId ? `/api/admin/plans/${planEditingId}` : "/api/admin/plans";
      const method = planEditingId ? "PUT" : "POST";

      const resp = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const json = await resp.json();

      if (json.error) {
        setPlanError(json.error);
      } else {
        setIsPlanModalOpen(false);
        alert(planEditingId ? "Plan updated successfully!" : "Plan created successfully!");
        fetchDashboardData();
      }
    } catch (err: any) {
      setPlanError(err.message || "Network request failed");
    } finally {
      setPlanSubmitting(false);
    }
  };

  // Open Edit Plan Modal
  const openEditPlan = (plan: Plan) => {
    setPlanEditingId(plan.id);
    setPlanForm({
      name: plan.name,
      priceMonthly: plan.priceMonthly,
      currency: plan.currency,
      maxProducts: plan.features?.maxProducts ?? 100,
      cloudBackup: !plan.features?.cloudBackup ? false : plan.features.cloudBackup,
      voiceAI: !plan.features?.voiceAI ? false : plan.features.voiceAI,
      appointments: !plan.features?.appointments ? false : plan.features.appointments,
      isActive: plan.isActive
    });
    setPlanError("");
    setIsPlanModalOpen(true);
  };

  // Open Create Plan Modal
  const openCreatePlan = () => {
    setPlanEditingId(null);
    setPlanForm({
      name: "",
      priceMonthly: 0,
      currency: "INR",
      maxProducts: 100,
      cloudBackup: false,
      voiceAI: false,
      appointments: false,
      isActive: true
    });
    setPlanError("");
    setIsPlanModalOpen(true);
  };

  // Handle Edit Subscription Submit
  const handleSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperadmin) {
      setSubError("Action forbidden: Support and operations cannot modify subscriptions.");
      return;
    }
    setSubSubmitting(true);
    setSubError("");

    const trialMs = subForm.trialEndsAt ? new Date(subForm.trialEndsAt + "T00:00:00").getTime() : null;
    const periodMs = subForm.currentPeriodEnd ? new Date(subForm.currentPeriodEnd + "T00:00:00").getTime() : null;

    const body = {
      planId: subForm.planId,
      status: subForm.status,
      trialEndsAt: trialMs,
      currentPeriodEnd: periodMs
    };

    try {
      const resp = await fetch(`/api/admin/subscriptions/${subEditingTenantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const json = await resp.json();

      if (json.error) {
        setSubError(json.error);
      } else {
        setIsSubModalOpen(false);
        alert("Tenant subscription updated successfully!");
        fetchDashboardData();
      }
    } catch (err: any) {
      setSubError(err.message || "Network request failed");
    } finally {
      setSubSubmitting(false);
    }
  };

  // Open Edit Subscription Modal
  const openEditSub = (tenant: TenantSubscription) => {
    setSubEditingTenantId(tenant.uid);
    setSubEditingTenantEmail(tenant.email || tenant.phone || tenant.uid);
    setSubForm({
      planId: tenant.subscription.planId || "free",
      status: tenant.subscription.status || "trialing",
      trialEndsAt: tenant.subscription.trialEndsAt 
        ? new Date(tenant.subscription.trialEndsAt).toISOString().split('T')[0] 
        : "",
      currentPeriodEnd: tenant.subscription.currentPeriodEnd 
        ? new Date(tenant.subscription.currentPeriodEnd).toISOString().split('T')[0] 
        : ""
    });
    setSubError("");
    setIsSubModalOpen(true);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 min-h-[60vh] text-slate-500 animate-pulse">
        <Clock className="w-10 h-10 animate-spin text-orange-500 mb-4" />
        <p className="font-bold">Gathering billing performance & subscriptions metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-3xl m-8">
        <h3 className="font-bold text-lg mb-2 flex items-center">
          <AlertOctagon className="w-5 h-5 mr-2 text-red-500" /> Error Loading Metrics
        </h3>
        <p className="text-sm">{error}</p>
        <button 
          onClick={fetchDashboardData}
          className="mt-4 inline-flex items-center justify-center text-sm font-bold bg-red-650 hover:bg-red-700 text-white rounded-xl px-4 py-2 transition duration-200"
        >
          Retry Load
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <PageHeader 
        title="SaaS Subscriptions & Billing" 
        description="Configure subscription plans, review system MRR metrics, adjust trials, and publish gated feature entitlements to mobile clients."
      />

      {/* KPI STATS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Active Monthly Recurring Revenue (MRR)" 
          value={new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(kpis.mrr)}
          subtitle="Sum of all currently paid plan subscriptions"
          icon={CreditCard}
        />
        <StatCard 
          title="Trials Expiring in 7 Days" 
          value={String(kpis.trialsEnding7Days)}
          subtitle="High intent trialing tenants list"
          icon={Clock}
        />
        <StatCard 
          title="Past Due Delinquent Users" 
          value={String(kpis.pastDueCount)}
          subtitle="Unpaid invoices / payment failures"
          icon={AlertOctagon}
        />
        <StatCard 
          title="Churned Accounts" 
          value={String(kpis.churnCount)}
          subtitle="Canceled/terminated tenant systems"
          icon={X}
        />
      </div>

      {/* TAB SELECTOR FOR DETAILS */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab("tenants")}
          className={`pb-4 px-6 font-bold text-sm border-b-2 transition-all duration-300 ${
            activeSubTab === "tenants"
              ? "border-[#F97316] text-[#F97316] font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Tenants Billing List
        </button>
        <button
          onClick={() => setActiveSubTab("plans")}
          className={`pb-4 px-6 font-bold text-sm border-b-2 transition-all duration-300 ${
            activeSubTab === "plans"
              ? "border-[#F97316] text-[#F97316] font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Plans Catalog CRUD
        </button>
      </div>

      {/* TABS INNER VIEWS */}
      {activeSubTab === "tenants" ? (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row justify-between gap-4">
            <input
              type="text"
              placeholder="Search by tenant email, category, plan name or UID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full md:max-w-md bg-white text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316] transition duration-200 shadow-sm"
            />
            
            <div className="text-xs text-slate-500 italic flex items-center pr-2">
              Showing {filteredTenants.length} accounts of {tenants.length} total.
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-[2rem] overflow-hidden shadow-sm">
            <AppTable 
              data={filteredTenants}
              columns={[
                {
                  accessorKey: "email",
                  header: "Tenant Account",
                  cell: (info: any) => {
                    const row = info.row.original;
                    return (
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 truncate max-w-xs">{row.email || "No Email"}</span>
                        <span className="text-xs text-slate-500 font-mono mt-0.5">{row.phone || "No Phone"}</span>
                        <span className="text-[10px] text-slate-400 font-mono mt-0.5">{row.uid}</span>
                      </div>
                    );
                  }
                },
                {
                  accessorKey: "category",
                  header: "Industry",
                  cell: (info: any) => <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2 py-1 rounded-full uppercase tracking-wider">{info.getValue() || "Retail"}</span>
                },
                {
                  accessorKey: "subscription.planName",
                  header: "Target Plan",
                  cell: (info: any) => {
                    const planName = info.getValue() as string;
                    return <span className="font-bold text-slate-800">{planName}</span>;
                  }
                },
                {
                  accessorKey: "subscription.status",
                  header: "Status",
                  cell: (info: any) => {
                    const status = (info.getValue() as string || "trialing").toLowerCase();
                    const badgeStatus = 
                      status === "active" ? "ACTIVE" :
                      status === "trialing" ? "COMPLETED" :
                      status === "past_due" ? "FLAGGED" : "VOIDED";
                    return <Badge status={badgeStatus} className="uppercase">{status}</Badge>;
                  }
                },
                {
                  accessorKey: "subscription.priceMonthly",
                  header: "MRR Impact",
                  cell: (info: any) => {
                    const row = info.row.original;
                    const val = Number(info.getValue() || 0);
                    return <span className="font-mono font-bold text-slate-900"><CurrencyText amount={val} /></span>;
                  }
                },
                {
                  accessorKey: "subscription.trialEndsAt",
                  header: "Trial Expiration",
                  cell: (info: any) => <DateText epochMs={info.getValue() as number | null} fallback="—" />
                },
                {
                  accessorKey: "subscription.currentPeriodEnd",
                  header: "Next Billing Due",
                  cell: (info: any) => <DateText epochMs={info.getValue() as number | null} fallback="—" />
                },
                {
                  id: "actions",
                  header: "Actions",
                  cell: (info: any) => {
                    const tenant = info.row.original;
                    return (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditSub(tenant)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#F97316] hover:text-orange-900 transition-colors cursor-pointer"
                        >
                          <FileEdit className="w-3.5 h-3.5" /> Quick Edit
                        </button>
                        <span className="text-slate-300">|</span>
                        <a 
                          href={`/portal/tenants/${tenant.uid}`}
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-950 underline"
                        >
                          Details
                        </a>
                      </div>
                    );
                  }
                }
              ]}
            />
          </div>
        </div>
      ) : (
        /* PLANS CATALOG VIEW */
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">
              SaaS products can be customized with exact count boundaries and AI-assistant microservice flag state toggling.
            </div>
            {isSuperadmin ? (
              <button
                onClick={openCreatePlan}
                className="inline-flex items-center justify-center rounded-2xl bg-[#F97316] hover:scale-[1.02] active:scale-95 duration-300 text-white text-xs font-bold px-4 py-2 cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Add New Plan Document
              </button>
            ) : (
              <div className="text-xs text-slate-400 font-semibold flex items-center bg-slate-50 py-1.5 px-3 rounded-xl border border-slate-200">
                <ShieldAlert className="w-4 h-4 mr-1 text-slate-500" /> Catalog Is Read-Only (Superadmin Only Editor)
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div 
                key={plan.id}
                className={`bg-white border rounded-[2.5rem] p-6 flex flex-col justify-between shadow-sm transition-all duration-300 relative overflow-hidden ${
                  plan.isActive ? "border-slate-100" : "border-slate-200 opacity-60 bg-slate-50/50"
                }`}
              >
                {!plan.isActive && (
                  <div className="absolute top-3 right-3">
                    <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full uppercase">Inactive</span>
                  </div>
                )}
                
                {plan.isActive && plan.priceMonthly > 0 && (
                  <div className="absolute top-3 right-3">
                    <span className="text-[10px] font-bold bg-green-50 text-green-700 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                      <Check className="w-2.5 h-2.5" /> Published
                    </span>
                  </div>
                )}

                <div>
                  <h4 className="text-lg font-black text-slate-900 tracking-tight">{plan.name}</h4>
                  
                  {/* PRICE DISPLAY */}
                  <div className="mt-2 flex items-baseline">
                    <span className="text-3xl font-extrabold text-slate-900 font-sans tracking-tight">
                      <CurrencyText amount={plan.priceMonthly} />
                    </span>
                    <span className="text-slate-400 text-xs font-semibold ml-1.5 uppercase">/ MONTH</span>
                  </div>

                  {/* DETAILS */}
                  <div className="mt-6 border-t border-slate-100 pt-4 space-y-3.5">
                    <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Calculated Features</h5>
                    
                    <ul className="space-y-2 text-xs">
                      <li className="flex items-center text-slate-700 gap-2 font-medium">
                        <Smartphone className="w-4 h-4 text-orange-500 flex-shrink-0" />
                        <span>Maximum Products limit: <b>{plan.features?.maxProducts ?? 20}</b> items in catalog</span>
                      </li>
                      <li className="flex items-center text-slate-700 gap-2 font-medium">
                        <Database className="w-4 h-4 text-orange-500 flex-shrink-0" />
                        <span>Cloud Database Auto Backups: {plan.features?.cloudBackup ? (
                          <span className="text-green-600 font-bold flex items-center"><Check className="w-3.5 h-3.5 ml-1" /> Approved</span>
                        ) : (
                          <span className="text-slate-400 flex items-center font-bold"><X className="w-3.5 h-3.5 ml-1" /> Locked</span>
                        )}</span>
                      </li>
                      <li className="flex items-center text-slate-700 gap-2 font-medium">
                        <Sparkles className="w-4 h-4 text-orange-500 flex-shrink-0" />
                        <span>Voice-activated AI billing module: {plan.features?.voiceAI ? (
                          <span className="text-green-600 font-bold flex items-center"><Check className="w-3.5 h-3.5 ml-1" /> Approved</span>
                        ) : (
                          <span className="text-slate-400 flex items-center font-bold"><X className="w-3.5 h-3.5 ml-1" /> Locked</span>
                        )}</span>
                      </li>
                      <li className="flex items-center text-slate-700 gap-2 font-medium">
                        <CalendarDays className="w-4 h-4 text-orange-500 flex-shrink-0" />
                        <span>Appointments and reservations logs: {plan.features?.appointments ? (
                          <span className="text-green-600 font-bold flex items-center"><Check className="w-3.5 h-3.5 ml-1" /> Approved</span>
                        ) : (
                          <span className="text-slate-400 flex items-center font-bold"><X className="w-3.5 h-3.5 ml-1" /> Locked</span>
                        )}</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-slate-50 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 block truncate max-w-[120px]">{plan.id}</span>
                  {isSuperadmin && (
                    <button
                      onClick={() => openEditPlan(plan)}
                      className="inline-flex items-center text-xs font-bold text-[#F97316] hover:text-orange-950 underline cursor-pointer"
                    >
                      <FileEdit className="w-3.5 h-3.5 mr-1" /> Edit Configuration
                    </button>
                  )}
                </div>
              </div>
            ))}

            {plans.length === 0 && (
              <div className="col-span-full bg-slate-50 border border-dashed border-slate-200 rounded-3xl p-12 text-center text-slate-400">
                <span>No plans found in system metadata. Click Add New Plan above to create.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PLAN CREATE / EDIT MODAL */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200 border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                {planEditingId ? "Edit Tier Parameters" : "Draft New Subscription Tier"}
              </h2>
              <button 
                className="text-slate-400 hover:text-slate-800 cursor-pointer" 
                onClick={() => setIsPlanModalOpen(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePlanSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Display Name</label>
                <input 
                  type="text"
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm({...planForm, name: e.target.value})}
                  className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  placeholder="e.g. Enterprise Advanced, F&B Premium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Monthly Price</label>
                  <input 
                    type="number"
                    required
                    min="0"
                    value={planForm.priceMonthly}
                    onChange={(e) => setPlanForm({...planForm, priceMonthly: Number(e.target.value)})}
                    className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Currency</label>
                  <select 
                    value={planForm.currency}
                    onChange={(e) => setPlanForm({...planForm, currency: e.target.value})}
                    className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 mt-3">
                <span className="text-xs text-slate-500 font-bold block mb-3 uppercase tracking-wide">Usage & Feature Provision Limits</span>
                
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-slate-500 font-medium block mb-1">Max Catalog Products: (Set limit boundaries)</label>
                    <input 
                      type="number"
                      required
                      min="1"
                      value={planForm.maxProducts}
                      onChange={(e) => setPlanForm({...planForm, maxProducts: Number(e.target.value)})}
                      className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2 px-3 border border-slate-200 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium select-none">
                      <input 
                        type="checkbox"
                        checked={planForm.cloudBackup}
                        onChange={(e) => setPlanForm({...planForm, cloudBackup: e.target.checked})}
                        className="rounded text-orange-500 focus:ring-orange-500 h-4 w-4"
                      />
                      <span>Deploys Automatic Cloud Backups</span>
                    </label>

                    <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium select-none mt-1">
                      <input 
                        type="checkbox"
                        checked={planForm.voiceAI}
                        onChange={(e) => setPlanForm({...planForm, voiceAI: e.target.checked})}
                        className="rounded text-orange-500 focus:ring-orange-500 h-4 w-4"
                      />
                      <span>Enables Voice-AI Sales Processing</span>
                    </label>

                    <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium select-none mt-1">
                      <input 
                        type="checkbox"
                        checked={planForm.appointments}
                        onChange={(e) => setPlanForm({...planForm, appointments: e.target.checked})}
                        className="rounded text-orange-500 focus:ring-orange-500 h-4 w-4"
                      />
                      <span>Enables Scheduling & Booking systems</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="flex items-center gap-2 text-xs text-slate-700 font-bold select-none cursor-pointer">
                  <input 
                    type="checkbox"
                    checked={planForm.isActive}
                    onChange={(e) => setPlanForm({...planForm, isActive: e.target.checked})}
                    className="rounded text-orange-500 focus:ring-orange-500 h-4 w-4"
                  />
                  <span>Publish Plan For Billing (Active Catalog)</span>
                </label>
              </div>

              {planError && (
                <div className="bg-red-50 text-red-650 text-xs font-semibold rounded-2xl p-3 border border-red-100">
                  {planError}
                </div>
              )}

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={planSubmitting}
                  className="rounded-2xl bg-[#F97316] px-5 py-2 text-xs font-bold text-white shadow-sm hover:scale-[1.02] active:scale-95 duration-300 disabled:opacity-60 cursor-pointer"
                >
                  {planSubmitting ? "Syncing..." : "Publish Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TENANT SUBSCRIPTION EDIT MODAL */}
      {isSubModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200 border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Active Operator Override</span>
                <h2 className="text-base font-black text-slate-900 tracking-tight truncate max-w-sm mt-0.5">
                  Update Subscription: {subEditingTenantEmail}
                </h2>
              </div>
              <button 
                className="text-slate-400 hover:text-slate-800 cursor-pointer" 
                onClick={() => setIsSubModalOpen(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubSubmit} className="p-6 space-y-4">
              <div>
                <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Plan Association</label>
                <select 
                  value={subForm.planId}
                  onChange={(e) => setSubForm({...subForm, planId: e.target.value})}
                  className="w-full bg-slate-50 hover:bg-slate-100 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-205 focus:outline-none focus:ring-2 focus:ring-[#F97316] transition"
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
                  value={subForm.status}
                  onChange={(e) => setSubForm({...subForm, status: e.target.value})}
                  className="w-full bg-slate-50 hover:bg-slate-100 text-slate-900 text-sm font-medium rounded-2xl py-2.5 px-4 border border-slate-205 focus:outline-none focus:ring-2 focus:ring-[#F97316] transition"
                >
                  <option value="trialing">Trialing</option>
                  <option value="active">Active (Paid)</option>
                  <option value="past_due">Past Due (Delinquent)</option>
                  <option value="canceled">Canceled</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Start/Extend Trial Ends At</label>
                  <input 
                    type="date"
                    value={subForm.trialEndsAt}
                    onChange={(e) => setSubForm({...subForm, trialEndsAt: e.target.value})}
                    className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2 px-3 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-500 font-bold block mb-1.5 uppercase tracking-wide">Current Period End</label>
                  <input 
                    type="date"
                    value={subForm.currentPeriodEnd}
                    onChange={(e) => setSubForm({...subForm, currentPeriodEnd: e.target.value})}
                    className="w-full bg-slate-50 text-slate-900 text-sm font-medium rounded-2xl py-2 px-3 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>
              </div>

              {subError && (
                <div className="bg-red-50 text-red-650 text-xs font-bold rounded-2xl p-3 border border-red-100">
                  {subError}
                </div>
              )}

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(false)}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel Override
                </button>
                <button
                  type="submit"
                  disabled={subSubmitting}
                  className="rounded-2xl bg-[#F97316] px-5 py-2 text-xs font-bold text-white shadow-sm hover:scale-[1.02] active:scale-95 duration-300 disabled:opacity-60 cursor-pointer"
                >
                  {subSubmitting ? "Syncing Override..." : "Save Overrides & Audits"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
