import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";

export function LoadingState({ message = "Loading...", className }: { message?: string, className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center p-12", className)}>
      <Loader2 className="h-8 w-8 animate-spin text-orange-500 mb-4" />
      <p className="text-sm text-slate-500 font-medium animate-pulse">{message}</p>
    </div>
  );
}
