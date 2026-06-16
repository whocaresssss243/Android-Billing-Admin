import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { 
  PageHeader, 
  StatCard, 
  LoadingState, 
  ErrorState, 
  CurrencyText, 
  Badge, 
  DateText 
} from "../../components/shared";
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from "recharts";
import { 
  Users, 
  CreditCard, 
  ShoppingCart, 
  TrendingUp, 
  Cpu, 
  Clock, 
  AlertOctagon, 
  CheckCircle, 
  Play, 
  ExternalLink, 
  Calendar, 
  ShieldAlert,
  Loader2
} from "lucide-react";
import { formatCurrency } from "../../lib/money";
import { useAuth } from "../../components/AuthProvider";

const COLORS = ['#F97316', '#6366f1', '#10b981', '#f43f5e', '#8b5cf6', '#eab308'];

export function Dashboard() {
  const { user } = useAuth();
  const isAnalyst = user?.role === "analyst";

  // Dashboard Sub Tab: "performance" (Analytics) vs "health" (Fleet & Alerts)
  const [dashboardSubTab, setDashboardSubTab] = useState<"performance" | "health">("performance");

  // Analytics states
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [range, setRange] = useState("30d"); // today, 7d, 30d, 12m, custom
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  // Health & Alerts states
  const [healthData, setHealthData] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState("");
  const [scanLoading, setScanLoading] = useState(false);

  // Fetch performance analytics
  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      let from: number | undefined;
      let to: number | undefined;

      const now = new Date();
      to = now.getTime();
      
      if (range === "today") {
        from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      } else if (range === "7d") {
        from = now.getTime() - 7 * 24 * 60 * 60 * 1000;
      } else if (range === "30d") {
        from = now.getTime() - 30 * 24 * 60 * 60 * 1000;
      } else if (range === "12m") {
        from = now.getTime() - 365 * 24 * 60 * 60 * 1000;
      } else if (range === "custom") {
        if (customFrom) from = new Date(customFrom).getTime();
        if (customTo) to = new Date(customTo).getTime() + 24 * 60 * 60 * 1000 - 1;
      }

      let url = "/api/admin/analytics";
      const params = new URLSearchParams();
      if (from) params.set("from", from.toString());
      if (to) params.set("to", to.toString());
      if (params.toString()) url += "?" + params.toString();

      const resp = await fetch(url);
      const json = await resp.json();
      if (json.error) throw new Error(json.error);
      setData(json.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch health KPIs & attention alerts
  const fetchHealthAndAlerts = async () => {
    setHealthLoading(true);
    setHealthError("");
    try {
      const [healthResp, alertsResp] = await Promise.all([
        fetch("/api/admin/health"),
        fetch("/api/admin/alerts")
      ]);
      const healthJson = await healthResp.json();
      const alertsJson = await alertsResp.json();

      if (healthJson.error) throw new Error(healthJson.error);
      if (alertsJson.error) throw new Error(alertsJson.error);

      setHealthData(healthJson.data);
      setAlerts(alertsJson.data || []);
    } catch (e: any) {
      setHealthError(e.message || "Could not retrieve fleet metrics log.");
    } finally {
      setHealthLoading(false);
    }
  };

  // Run alert rules check-in diagnostics
  const handleRunDiagnostics = async () => {
    if (isAnalyst) {
      alert("Role violation: Analyst contains read-only diagnostic authorization.");
      return;
    }
    setScanLoading(true);
    try {
      const resp = await fetch("/api/admin/health/diagnose", { method: "POST" });
      const json = await resp.json();
      if (json.error) throw new Error(json.error);
      alert(json.data?.message || "Diagnostic rules executed successfully!");
      fetchHealthAndAlerts();
    } catch (e: any) {
      alert("Diagnostics pipeline failed: " + e.message);
    } finally {
      setScanLoading(false);
    }
  };

  // Dismiss / Clear system alerts
  const handleResolveAlert = async (alertId: string) => {
    if (isAnalyst) {
      alert("Role violation: Analysts cannot resolve alerts.");
      return;
    }
    try {
      const resp = await fetch(`/api/admin/alerts/${alertId}/resolve`, { method: "POST" });
      const json = await resp.json();
      if (json.error) throw new Error(json.error);
      setAlerts(prev => prev.filter(al => al.id !== alertId));
    } catch (e: any) {
      alert("Failed to clear flagging warning: " + e.message);
    }
  };

  useEffect(() => {
    if (range !== "custom" || (customFrom && customTo)) {
      fetchAnalytics();
    }
  }, [range, customFrom, customTo]);

  useEffect(() => {
    if (dashboardSubTab === "health") {
      fetchHealthAndAlerts();
    }
  }, [dashboardSubTab]);

  if (error) return <ErrorState message={error} />;

  // Prepare chart data
  const gmvChartData = Object.keys(data?.gmvPerDay || {}).sort().map(d => ({ date: d, GMV: data.gmvPerDay[d] }));
  const ordersChartData = Object.keys(data?.ordersPerDay || {}).sort().map(d => ({ date: d, Orders: data.ordersPerDay[d] }));
  const tenantsChartData = Object.keys(data?.tenantsJoinedPerWeek || {}).sort().map(d => ({ week: d, Tenants: data.tenantsJoinedPerWeek[d] }));
  
  const categoryChartData = Object.keys(data?.categoryMix || {}).map((key, i) => ({
    name: key,
    value: data.categoryMix[key],
    color: COLORS[i % COLORS.length]
  }));

  const paymentChartData = Object.keys(data?.paymentSplit || {}).map((key, i) => ({
    name: key,
    value: data.paymentSplit[key],
    color: COLORS[i % COLORS.length]
  }));

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12 space-y-8">
      
      {/* HEADER SECTION WITH NAVIGATION TAB SELECTORS */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 border-b border-slate-100 pb-6">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight font-sans">
            {dashboardSubTab === "performance" ? "Fleet Performance Analytics" : "SaaS Fleet Health & Alerts"}
          </h2>
          <p className="mt-1 text-slate-500 font-medium text-sm">
            {dashboardSubTab === "performance" 
              ? "Monitor billing performance, operational trends, and cross-tenant GMV mix." 
              : "Verify local database backup freshness, app version spread, and active alert systems."}
          </p>
        </div>

        <div className="flex bg-slate-100/80 p-1 rounded-2xl border border-slate-200">
          <button
            onClick={() => setDashboardSubTab("performance")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all duration-300 ${
              dashboardSubTab === "performance"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            Performance Analytics
          </button>
          <button
            onClick={() => setDashboardSubTab("health")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all duration-300 flex items-center gap-1.5 ${
              dashboardSubTab === "health"
                ? "bg-white text-[#F97316] shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            Device Fleet Health {alerts.length > 0 && (
              <span className="w-2 h-2 bg-red-500 rounded-full animate-ping" />
            )}
          </button>
        </div>
      </div>

      {/* PERFORMANCE ANALYTICS VIEW */}
      {dashboardSubTab === "performance" ? (
        <>
          <div className="flex flex-col sm:flex-row justify-end items-end sm:items-center gap-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mr-1">Timeframe Selector</span>
            <select 
              value={range} 
              onChange={e => setRange(e.target.value)}
              className="border border-slate-200 rounded-2xl bg-white text-slate-900 font-bold py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#F97316] shadow-sm"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="12m">Last 12 Months</option>
              <option value="custom">Custom Range</option>
            </select>
            {range === "custom" && (
              <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-4">
                <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="border border-slate-200 rounded-2xl p-2 text-xs" />
                <span className="text-slate-400">-</span>
                <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="border border-slate-200 rounded-2xl p-2 text-xs" />
              </div>
            )}
          </div>

          <div className="text-xs bg-indigo-50 text-indigo-800 p-4 rounded-3xl border border-indigo-150 shadow-sm leading-relaxed">
             <span className="font-extrabold mr-1 bg-indigo-200 px-2 py-0.5 rounded-full uppercase tracking-wider text-[10px]">Architecture Note:</span> 
             Dashboard uses live collection-group scans for the prototype. For production wide ranges, a nightly Cloud Function should roll up metrics to <code>analytics_daily</code>.
             Item-level analytics (top sellers) are unavailable until order line items are fully synced (Sync Remediation Phase).
          </div>

          {loading ? <LoadingState /> : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard 
                  title="Total Tenants" 
                  value={data.totalTenants} 
                  subtitle={`${data.newTenants} new, ${data.activeTenants} active in range`}
                  icon={Users}
                />
                <StatCard 
                  title="Paying Tenants" 
                  value={data.payingTenants} 
                  subtitle="Active subscriptions across fleet"
                  icon={CreditCard}
                  valueClassName="text-indigo-500"
                />
                <StatCard 
                  title="Fleet $ GMV" 
                  value={formatCurrency(data.gmv)} 
                  subtitle={`${formatCurrency(data.taxCollected)} tax collected`}
                  icon={TrendingUp}
                  valueClassName="text-[#F97316]"
                />
                <StatCard 
                  title="Orders Processed" 
                  value={data.ordersProcessed} 
                  subtitle={`${formatCurrency(data.avgOrderValue)} avg order value`}
                  icon={ShoppingCart}
                  valueClassName="text-emerald-500"
                />
              </div>

              {/* RECHARTS INTUITIVE CHARTS */}
              <div className="grid gap-6 lg:grid-cols-2">
                
                {/* GMV LINE CHART */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6">Gross Merchandise Value (GMV) Trend</h3>
                   <div className="h-64">
                     <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={gmvChartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{fontSize: 11, fill: '#64748b'}} tickMargin={10} minTickGap={20} />
                          <YAxis tick={{fontSize: 11, fill: '#64748b'}} tickFormatter={(val) => `${val/1000}k`} />
                          <Tooltip formatter={(value: number) => formatCurrency(value)} />
                          <Line type="monotone" dataKey="GMV" stroke="#F97316" strokeWidth={3.5} dot={false} activeDot={{r: 6}} />
                        </LineChart>
                     </ResponsiveContainer>
                   </div>
                </div>

                {/* VOLUME BAR CHART */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6">Orders Processing Volume</h3>
                   <div className="h-64">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={ordersChartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{fontSize: 11, fill: '#64748b'}} tickMargin={10} />
                          <YAxis tick={{fontSize: 11, fill: '#64748b'}} />
                          <Tooltip />
                          <Bar dataKey="Orders" fill="#6366f1" radius={[4, 4, 0, 0]} />
                        </BarChart>
                     </ResponsiveContainer>
                   </div>
                </div>

                {/* PAYMENT SPLIT */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6">Payment Method Split</h3>
                   <div className="h-64 flex items-center justify-center">
                     {paymentChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={paymentChartData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label={({name, percent}) => `${name} (${(percent * 100).toFixed(0)}%)`}>
                              {paymentChartData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                     ) : (
                        <span className="text-slate-400 text-xs italic">No transactions / payment records matched.</span>
                     )}
                   </div>
                </div>

                {/* CATEGORY MIX */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6">Merchants Category Mix</h3>
                   <div className="h-64 flex items-center justify-center">
                     {categoryChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={categoryChartData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label={({name}) => name}>
                              {categoryChartData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                     ) : (
                        <span className="text-slate-400 text-xs italic">No category registrations recorded.</span>
                     )}
                   </div>
                </div>
              </div>

              {/* FIRST-SEEN LEADERBOARD & TIMELINES */}
              <div className="grid gap-6 lg:grid-cols-2">
                 <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6">Top Performing Tenants by GMV</h3>
                   <div className="space-y-4">
                     {data.topTenants.length > 0 ? data.topTenants.map((t: any, idx: number) => (
                       <div key={t.uid} className="flex justify-between items-center group border-b border-dashed border-slate-100 pb-2.5 last:border-0 last:pb-0">
                          <div className="flex items-center">
                             <div className="w-6 text-sm font-black text-slate-300">{idx + 1}.</div>
                             <Link to={`/portal/tenants/${t.uid}`} className="font-bold text-xs text-slate-800 hover:text-[#F97316] transition-colors leading-none">
                               {t.name}
                             </Link>
                          </div>
                          <div className="text-xs font-mono font-bold text-slate-900 border border-slate-100 bg-slate-50/50 px-2 py-1 rounded-xl">
                            <CurrencyText amount={t.amount} />
                          </div>
                       </div>
                     )) : (
                       <div className="text-slate-400 text-xs py-8 text-center italic">No transactions logged in this range.</div>
                     )}
                   </div>
                 </div>

                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6">New SMB Subscribing Cohort (Weekly)</h3>
                   <div className="h-64">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={tenantsChartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="week" tick={{fontSize: 11, fill: '#64748b'}} tickMargin={10} />
                          <YAxis tick={{fontSize: 11, fill: '#64748b'}} allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="Tenants" fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                     </ResponsiveContainer>
                   </div>
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        
        /* FLEET HEALTH & DEVICE STABILITY VIEW */
        <div className="space-y-8 animate-in fade-in duration-300">
          
          {/* OPERATIONAL BANNER */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm gap-4">
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                <Cpu className="w-4 h-4 text-[#F97316]" /> Operational Diagnostics Console
              </h4>
              <p className="text-xs text-slate-400 font-medium">
                Trigger diagnostic scripts to query all client setups, populate warnings, detect storage fallbacks, or record app version drops.
              </p>
            </div>
            
            {!isAnalyst ? (
              <button
                disabled={scanLoading}
                onClick={handleRunDiagnostics}
                className="inline-flex items-center justify-center rounded-2xl bg-[#F97316] text-white text-xs font-bold px-4 py-2.5 shadow-md hover:scale-[1.02] active:scale-95 duration-300 disabled:opacity-60 cursor-pointer"
              >
                {scanLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Analyzing Fleet...
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 mr-1.5" /> Execute Diagnostics Rules
                  </>
                )}
              </button>
            ) : (
              <div className="text-xs text-slate-400 font-semibold bg-slate-50 px-3 py-1.5 border border-slate-100 rounded-xl">
                ReadOnly Analyst Credentials
              </div>
            )}
          </div>

          {healthLoading ? (
            <div className="flex flex-col items-center justify-center p-12 min-h-[40vh] text-slate-500 animate-pulse">
              <Loader2 className="w-8 h-8 animate-spin text-orange-500 mb-4" />
              <p className="font-bold text-xs uppercase tracking-wide">Retrieving stability logs...</p>
            </div>
          ) : healthError ? (
            <div className="bg-red-50 text-red-650 p-6 rounded-3xl border border-red-100 flex items-center">
              <AlertOctagon className="w-5 h-5 mr-2 text-red-500" />
              <span className="font-bold">{healthError}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* PRIMARY HEALTH STATUS CHARTS & HISTOGRAMS (COL SPAN 2) */}
              <div className="lg:col-span-2 space-y-8">
                
                {/* HEALTH COUNT COMPACT STATS */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider mb-1">Backup Fresh (&lt;7d)</span>
                    <span className="text-2xl font-black font-sans text-slate-900 tracking-tight block">
                      {healthData?.summary?.freshBackupCount ?? 0} <span className="text-xs font-medium text-slate-400">machines</span>
                    </span>
                    <Badge status="COMPLETED" className="mt-2 inline-block">Healthy State</Badge>
                  </div>

                  <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider mb-1">Stale Cloud Backup</span>
                    <span className="text-2xl font-black font-sans text-slate-900 tracking-tight block">
                      {healthData?.summary?.staleBackupCount ?? 0} <span className="text-xs font-medium text-slate-400">offline</span>
                    </span>
                    <Badge status="FLAGGED" className="mt-2 inline-block">Needs Manual sync</Badge>
                  </div>

                  <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider mb-1">No Cloud Backup Recorded</span>
                    <span className="text-2xl font-black font-sans text-slate-900 tracking-tight block">
                      {healthData?.summary?.neverBackedUpCount ?? 0} <span className="text-xs font-medium text-slate-400">vulnerable</span>
                    </span>
                    <Badge status="VOIDED" className="mt-2 inline-block">Urgent Attention</Badge>
                  </div>
                </div>

                {/* APP VERSION SPREAD HISTOGRAM */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6 block">Android Fleet Version Spread Histogram</h4>
                  <div className="h-60">
                    {healthData?.versionHistogram && healthData.versionHistogram.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={healthData.versionHistogram}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="version" tick={{fontSize: 11, fill: '#64748b'}} />
                          <YAxis tick={{fontSize: 11, fill: '#64748b'}} allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#F97316" radius={[4, 4, 0, 0]} barSize={40} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="p-8 text-center text-slate-400 text-xs italic">No client build data recorded.</div>
                    )}
                  </div>
                </div>

                {/* VULNERABLE CLIENTS BACKUPS TRACKER */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest">Backup Freshness Alarm List</h4>
                    <p className="text-[11px] text-slate-400 italic leading-relaxed mt-1">
                      Per-tenant backup signals. Out-of-sync or stale backups leave SMBs vulnerable to data loss upon local app migrations or hardware crashes.
                    </p>
                  </div>

                  <div className="overflow-x-auto border border-slate-100 rounded-3xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wide">Tenant Identifier</th>
                          <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wide">Current Version</th>
                          <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wide">Last Sync Timestamp</th>
                          <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wide">Freshness Alarm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 text-xs font-medium text-slate-700">
                        {healthData?.staleTenants && healthData.staleTenants.length > 0 ? (
                          healthData.staleTenants.map((t: any) => (
                            <tr key={t.uid} className="hover:bg-slate-50/50 transition">
                              <td className="py-3 px-4">
                                <div className="flex flex-col">
                                  <Link to={`/portal/tenants/${t.uid}`} className="font-extrabold text-[#F97316] hover:underline">
                                    {t.name}
                                  </Link>
                                  <span className="text-[9px] text-slate-400 font-mono mt-0.5">{t.uid}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <span className="font-mono bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                  {t.appVersion}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono font-semibold text-slate-500">
                                {t.lastBackupAt ? <DateText epochMs={t.lastBackupAt} /> : "NEVER BACKED UP"}
                              </td>
                              <td className="py-3 px-4">
                                <Badge status={t.status === "NEVER_BACKED_UP" ? "VOIDED" : "FLAGGED"}>
                                  {t.status === "NEVER_BACKED_UP" ? "NO BACKUP" : "STALE > 7 DAYS"}
                                </Badge>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-400 italic">
                              🎉 100% of tenants are backed up and healthy! Zero active backup alarms detected.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* SIDE ALERTS BOX (ATTENTION INBOX) + FIRST-PARTY CONSOLE LINKS (COL SPAN 1) */}
              <div className="lg:col-span-1 space-y-8">
                
                {/* ATTENTION ALERTS INBOX */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-50 pb-3">
                    <div className="flex items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                      </span>
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest">Attention Inbox</h4>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-full">
                      {alerts.length} Active System Flags
                    </span>
                  </div>

                  <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                    {alerts.map((al) => (
                      <div 
                        key={al.id} 
                        className={`p-4 rounded-2xl border flex flex-col gap-2.5 transition duration-300 hover:shadow-inner ${
                          al.severity === "CRITICAL" 
                            ? "bg-red-50/50 border-red-100" 
                            : al.severity === "WARNING" 
                            ? "bg-amber-50/40 border-amber-200" 
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex justify-between items-start gap-1">
                          <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            al.severity === "CRITICAL" 
                              ? "bg-red-100 text-red-700" 
                              : al.severity === "WARNING" 
                              ? "bg-amber-100 text-amber-700" 
                              : "bg-slate-200 text-slate-600"
                          }`}>
                            {al.severity} • {al.type}
                          </span>
                          
                          {!isAnalyst && (
                            <button
                              onClick={() => handleResolveAlert(al.id)}
                              className="text-[10px] font-bold text-indigo-600 hover:text-indigo-900 hover:underline cursor-pointer flex items-center"
                              title="Resolve alert as solved"
                            >
                              Dismiss
                            </button>
                          )}
                        </div>

                        <p className="text-xs text-slate-700 font-medium leading-relaxed">
                          {al.message}
                        </p>

                        <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1 pt-1 border-t border-dashed border-slate-100">
                          <span className="font-bold truncate max-w-[120px]">{al.tenantEmail}</span>
                          <span className="font-mono"><DateText epochMs={al.timestamp} /></span>
                        </div>
                      </div>
                    ))}

                    {alerts.length === 0 && (
                      <div className="text-center py-12 text-slate-400 flex flex-col items-center justify-center gap-2">
                        <CheckCircle className="w-8 h-8 text-green-500 animate-bounce" />
                        <span className="text-xs italic font-bold">Zero active alarms. Clean operational state!</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* THIRD-PARTY TELEMETRY DEEP LINKS */}
                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm space-y-4">
                  <div className="border-b border-slate-50 pb-3">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest">Platform Console Links</h4>
                    <p className="text-[10px] text-slate-400 mt-1 font-medium leading-relaxed">
                      EazePOS Android app includes standard Google Firebase integrations. Select references to view analytics.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <a
                      href="https://console.firebase.google.com/project/androidbilling-f801b/crashlytics"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex justify-between items-center p-3 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-2xl group transition"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-orange-500Group-hover:scale-110" />
                        Firebase Crashlytics Diagnostics
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-800" />
                    </a>

                    <a
                      href="https://console.firebase.google.com/project/androidbilling-f801b/analytics/overview"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex justify-between items-center p-3 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-2xl group transition"
                    >
                      <span className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-orange-500 group-hover:scale-110" />
                        Google Analytics Console
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-800" />
                    </a>

                    <a
                      href="https://console.firebase.google.com/project/androidbilling-f801b/firestore/data"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex justify-between items-center p-3 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-2xl group transition"
                    >
                      <span className="flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-[#F97316] group-hover:scale-110" />
                        Firestore Central Databases
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-800" />
                    </a>
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>
      )}

    </div>
  );
}
