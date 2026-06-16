import React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export function ErrorState({ title = "Something went wrong", message, action, className }: { title?: string, message?: string, action?: React.ReactNode, className?: string }) {
  return (
    <div className={cn("rounded-[2rem] bg-red-50 p-6 flex flex-col items-center justify-center text-center", className)}>
      <AlertCircle className="h-10 w-10 text-red-500 mb-4" />
      <h3 className="text-sm font-bold text-red-800">{title}</h3>
      {message && <div className="mt-2 text-sm text-red-600 max-w-md">{message}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
