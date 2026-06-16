import React from "react";
import { formatDateString } from "../../lib/date";
import { cn } from "../../lib/utils";

interface DateTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  epochMs?: number;
  fallback?: string;
  className?: string;
}

export function DateText({ epochMs, fallback = "-", className, ...props }: DateTextProps) {
  return (
    <span className={cn("text-sm text-slate-500 whitespace-nowrap", className)} {...props}>
      {epochMs ? formatDateString(epochMs, "MMM d, yyyy HH:mm") : fallback}
    </span>
  );
}
