import React from "react";
import { cn } from "../../lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, description, action, className }: PageHeaderProps) {
  return (
    <div className={cn("sm:flex sm:items-center sm:justify-between mb-8", className)}>
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">{title}</h1>
        {description && <p className="mt-2 text-sm text-slate-500 max-w-2xl">{description}</p>}
      </div>
      {action && <div className="mt-4 sm:ml-4 sm:mt-0">{action}</div>}
    </div>
  );
}
