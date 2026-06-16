import React from "react";
import { cn } from "../../lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status?: "COMPLETED" | "ACTIVE" | "HELD" | "PAST_DUE" | "VOIDED" | "CANCELED" | string;
  className?: string;
  children?: React.ReactNode;
}

export function Badge({ status, className, children, ...props }: BadgeProps) {
  let colorClass = "bg-slate-100 text-slate-800"; // default

  switch (status?.toUpperCase()) {
    case "COMPLETED":
    case "ACTIVE":
      colorClass = "bg-green-100 text-green-800 font-bold";
      break;
    case "HELD":
    case "PAST_DUE":
      colorClass = "bg-amber-100 text-amber-800 font-bold";
      break;
    case "VOIDED":
    case "CANCELED":
      colorClass = "bg-red-100 text-red-800 font-bold";
      break;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs tracking-wider uppercase",
        colorClass,
        className
      )}
      {...props}
    >
      {children || status}
    </span>
  );
}
