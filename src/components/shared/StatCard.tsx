import React from "react";
import { cn } from "../../lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  className?: string;
  valueClassName?: string;
}

export function StatCard({ title, value, subtitle, icon: Icon, className, valueClassName }: StatCardProps) {
  return (
    <div className={cn("bg-white/90 backdrop-blur-xl border border-slate-100 rounded-[2.5rem] p-6 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)] relative overflow-hidden group hover:-translate-y-2 transition-all duration-300", className)}>
      <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
        {Icon && <Icon className="w-20 h-20" />}
      </div>
      <h3 className="text-lg font-bold text-slate-900 tracking-tight">{title}</h3>
      <p className={cn("mt-4 text-4xl font-black text-orange-500", valueClassName)}>{value}</p>
      {subtitle && <p className="mt-2 text-sm text-slate-500">{subtitle}</p>}
    </div>
  );
}
