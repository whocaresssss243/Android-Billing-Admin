import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader, AppTable, Badge, DateText } from "../../components/shared";
import { Search, Filter } from "lucide-react";

export function Tenants() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const fetchTenants = async () => {
    setLoading(true);
    let url = "/api/admin/tenants?";
    if (search) url += `search=${encodeURIComponent(search)}&`;
    if (category) url += `category=${encodeURIComponent(category)}`;

    try {
      const resp = await fetch(url);
      const json = await resp.json();
      if (json.data) {
        setTenants(json.data.tenants || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, [category]); // re-fetch on category change

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTenants();
  };

  const columns = [
    {
      id: "business",
      header: "Business",
      cell: (info: any) => {
        const t = info.row.original;
        return (
          <Link to={`/portal/tenants/${t.uid}`} className="block relative group">
            <span className="block font-bold text-slate-800 group-hover:text-orange-600 transition-colors">{t.email || t.phone || "Unknown"}</span>
            <span className="block text-xs text-slate-500 font-mono mt-0.5">{t.uid}</span>
          </Link>
        );
      },
    },
    {
      accessorKey: "category",
      header: "Category",
      cell: (info: any) => {
        const cat = info.getValue() as string;
        return <Badge status={cat ? "ACTIVE" : ""} className="bg-indigo-100 text-indigo-800">{cat || "Uncategorized"}</Badge>;
      },
    },
    {
      id: "subscription",
      header: "Subscription",
      cell: (info: any) => {
        const sub = info.row.original.subscription;
        return <Badge status={sub?.status || "INACTIVE"}>{sub?.status || "Free/Trial"}</Badge>;
      },
    },
    {
      accessorKey: "createdAt",
      header: "Joined",
      cell: (info: any) => <DateText epochMs={info.getValue() as number} />,
    },
  ];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <PageHeader 
        title="Tenants" 
        description="Manage your SMB customers, view their health, and provide support."
      />

      <div className="mb-6 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-96">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-slate-400" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-2xl leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 transition-all sm:text-sm shadow-sm"
            placeholder="Search by email or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>

        <div className="flex items-center gap-2">
          <Filter className="h-5 w-5 text-slate-400" />
          <select 
            value={category} 
            onChange={e => setCategory(e.target.value)}
            className="border border-slate-200 rounded-2xl py-2 pl-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 shadow-sm"
          >
            <option value="">All Categories</option>
            <option value="fb">Food & Beverage</option>
            <option value="retail">Retail</option>
            <option value="services">Services</option>
          </select>
        </div>
      </div>

      <AppTable columns={columns} data={tenants} loading={loading} />
    </div>
  );
}
