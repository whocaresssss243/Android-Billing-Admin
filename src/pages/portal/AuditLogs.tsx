import React, { useEffect, useState } from "react";
import { 
  PageHeader, 
  Badge, 
  DateText 
} from "../../components/shared";
import { 
  Search, 
  Download, 
  ChevronDown, 
  ChevronUp, 
  AlertOctagon, 
  Clock, 
  User, 
  Tag, 
  Filter
} from "lucide-react";
import { useAuth } from "../../components/AuthProvider";

interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetUid: string;
  before: any;
  after: any;
  timestamp: number;
}

export function AuditLogs() {
  const { user } = useAuth();
  const isSuperadmin = user?.role === "superadmin";

  // Data state
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Search state
  const [actorEmail, setActorEmail] = useState("");
  const [action, setAction] = useState("");
  const [targetUid, setTargetUid] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  
  // Pagination
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Expanded Log Details
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        limit: limit.toString(),
        page: page.toString(),
      });
      if (actorEmail) params.append("actorEmail", actorEmail);
      if (action) params.append("action", action);
      if (targetUid) params.append("targetUid", targetUid);
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const resp = await fetch(`/api/admin/audit?${params.toString()}`);
      const json = await resp.json();
      if (json.data) {
        setLogs(json.data.logs);
        setTotalPages(json.data.pagination.totalPages || 1);
        setTotalCount(json.data.pagination.total || 0);
      } else {
        setError(json.error || "Failed to fetch audit log entries");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred while loading audit trace.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1); // Reset page on new parameters
    fetchLogs();
  };

  const handleClearFilters = () => {
    setActorEmail("");
    setAction("");
    setTargetUid("");
    setStartDate("");
    setEndDate("");
    setPage(1);
    setTimeout(() => fetchLogs(), 50);
  };

  const handleExport = async () => {
    if (!isSuperadmin) {
      alert("Permission denied. Only Superadmins can export raw audits.");
      return;
    }
    try {
      window.open("/api/admin/audit/export", "_blank");
    } catch (err: any) {
      alert("Error exporting logs: " + err.message);
    }
  };

  const toggleExpandLog = (id: string) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  // Helper to render before/after diff logic beautifully
  const renderValueDiff = (beforeVal: any, afterVal: any) => {
    if (beforeVal === null && afterVal === null) {
      return <div className="text-slate-400 italic text-xs">No modified fields or state recorded.</div>;
    }

    const beforeStr = beforeVal ? JSON.stringify(beforeVal, null, 2) : "None (Created)";
    const afterStr = afterVal ? JSON.stringify(afterVal, null, 2) : "None (Deleted)";

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
        <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl overflow-x-auto font-mono text-xs max-h-72">
          <span className="text-[10px] font-bold text-red-500 uppercase block mb-1">State Before (-)</span>
          <pre className="text-red-650">{beforeStr}</pre>
        </div>
        <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl overflow-x-auto font-mono text-xs max-h-72">
          <span className="text-[10px] font-bold text-green-600 uppercase block mb-1">State After (+)</span>
          <pre className="text-green-700">{afterStr}</pre>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageHeader 
          title="Security & System Audit Logs" 
          description="Track administrative actions, subscription overrides, custom support operations, password resets, and user access records."
        />

        {isSuperadmin && (
          <button
            onClick={handleExport}
            className="inline-flex items-center justify-center rounded-2xl bg-slate-900 text-white text-xs font-bold px-4 py-2.5 shadow-md hover:scale-[1.02] active:scale-95 duration-300 cursor-pointer animate-in fade-in"
          >
            <Download className="w-4 h-4 mr-1.5" /> Export Full History (.JSON)
          </button>
        )}
      </div>

      {/* FILTER CONTROLS FORM */}
      <form onSubmit={handleSearchSubmit} className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Filter className="w-4 h-4 text-[#F97316]" />
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider font-sans">Search Filters</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div>
            <label className="text-xs text-slate-400 font-bold block mb-1 uppercase tracking-wide">Actor (Email/ID)</label>
            <div className="relative">
              <input 
                type="text" 
                value={actorEmail} 
                onChange={(e) => setActorEmail(e.target.value)}
                placeholder="e.g. admin@eazepos"
                className="w-full bg-slate-50 text-slate-900 text-xs rounded-xl py-2 px-3 pl-8 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 font-bold block mb-1 uppercase tracking-wide">Action Keyword</label>
            <div className="relative">
              <input 
                type="text" 
                value={action} 
                onChange={(e) => setAction(e.target.value)}
                placeholder="e.g. reset_password, edit"
                className="w-full bg-slate-50 text-slate-900 text-xs rounded-xl py-2 px-3 pl-8 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 font-bold block mb-1 uppercase tracking-wide">Target UUID</label>
            <div className="relative">
              <input 
                type="text" 
                value={targetUid} 
                onChange={(e) => setTargetUid(e.target.value)}
                placeholder="e.g. tenant UID"
                className="w-full bg-slate-50 text-slate-900 text-xs rounded-xl py-2 px-3 pl-8 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#F97316]"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 font-bold block mb-1 uppercase tracking-wide">From Date</label>
            <input 
              type="date" 
              value={startDate} 
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-50 text-slate-900 text-xs rounded-xl py-2 px-3 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#F97316]"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 font-bold block mb-1 uppercase tracking-wide">To Date</label>
            <input 
              type="date" 
              value={endDate} 
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-50 text-slate-900 text-xs rounded-xl py-2 px-3 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#F97316]"
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 font-sans">
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 transition cursor-pointer"
          >
            Clear Filters
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#F97316] text-white px-5 py-2 text-xs font-bold shadow-sm hover:scale-[1.02] active:scale-95 duration-300 cursor-pointer"
          >
            Apply Filters
          </button>
        </div>
      </form>

      {/* TABLE */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 min-h-[40vh] text-slate-500 animate-pulse">
          <Clock className="w-10 h-10 animate-spin text-orange-500 mb-4" />
          <p className="font-bold text-xs uppercase tracking-wider">Consulting ledger... Loading matching records</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 text-red-650 p-6 rounded-3xl border border-red-100 flex items-center">
          <AlertOctagon className="w-5 h-5 mr-2 text-red-500 flex-shrink-0" />
          <span className="font-bold text-xs">{error}</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-100 rounded-[2.5rem] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-[#f8fafc] text-slate-400 font-bold uppercase tracking-widest text-[10px] border-b border-slate-100">
                  <tr>
                    <th className="py-4 px-6 w-12 text-center"></th>
                    <th className="py-4 px-6">Operation Time</th>
                    <th className="py-4 px-6">Triggered By</th>
                    <th className="py-4 px-6">Action Name</th>
                    <th className="py-4 px-6">Target Object</th>
                    <th className="py-4 px-6">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-slate-700 font-medium whitespace-nowrap text-xs">
                  {logs.map((row) => {
                    const isExpanded = expandedLogId === row.id;
                    const isReadObj = row.action.startsWith("export") || row.action.startsWith("view");

                    return (
                      <React.Fragment key={row.id}>
                        <tr className="hover:bg-slate-50/50 transition">
                          <td className="py-4 px-6 text-center">
                            <button 
                              onClick={() => toggleExpandLog(row.id)}
                              className="text-slate-400 hover:text-slate-800 p-1 cursor-pointer"
                              title={isExpanded ? "Collapse Details" : "Expand Diff Logs"}
                            >
                              {isExpanded ? <ChevronUp className="w-4.5 h-4.5 text-[#F97316]" /> : <ChevronDown className="w-4.5 h-4.5" />}
                            </button>
                          </td>
                          <td className="py-4 px-6 font-mono font-bold text-slate-500">
                            <DateText epochMs={row.timestamp} />
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-800 text-xs">{row.actorEmail || "System Automation"}</span>
                              <span className="text-[10px] text-slate-400 font-mono mt-0.5">{row.actorUid}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <Badge status={isReadObj ? "COMPLETED" : "ACTIVE"}>
                              {row.action.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex flex-col">
                              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full uppercase tracking-wider text-center max-w-[120px]">
                                {row.targetType}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono mt-1">{row.targetUid || "N/A"}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <button
                              onClick={() => toggleExpandLog(row.id)}
                              className="text-xs font-bold text-indigo-600 hover:text-indigo-900 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              {isExpanded ? "Hide Logs" : "View Payload"}
                            </button>
                          </td>
                        </tr>

                        {/* NESTED DETAIL EXPANSION ROW */}
                        {isExpanded && (
                          <tr className="bg-slate-50/40">
                            <td colSpan={6} className="p-6 border-b border-slate-100 animate-in slide-in-from-top-1 duration-200">
                              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm whitespace-normal">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-3 border-b border-slate-50 mb-4 gap-2">
                                  <span className="text-xs font-black text-slate-800 uppercase tracking-widest font-sans">
                                    Audit Payload Diff Inspector — ID: {row.id}
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-400 font-mono">
                                    Actor UID: {row.actorUid}
                                  </span>
                                </div>
                                
                                {renderValueDiff(row.before, row.after)}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {logs.length === 0 && (
              <div className="p-12 text-center text-slate-400 font-bold italic text-xs">
                No system auditor actions matched these query parameters.
              </div>
            )}
          </div>

          {/* TABLE PAGINATION */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center bg-white p-4 rounded-3xl border border-slate-100 shadow-sm font-sans">
              <span className="text-xs font-bold text-slate-500">
                Page <b className="text-slate-800">{page}</b> of <b className="text-slate-800">{totalPages}</b> ({totalCount} absolute records found)
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 bg-white disabled:opacity-40 hover:bg-slate-50 transition cursor-pointer"
                >
                  Previous
                </button>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 bg-white disabled:opacity-40 hover:bg-slate-50 transition cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
