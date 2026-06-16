import React from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Home } from "lucide-react";

export function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in-95 duration-500">
      <div className="relative mb-6">
        <div className="absolute inset-0 bg-orange-100 rounded-full blur-xl scale-125 opacity-70 animate-pulse"></div>
        <div className="relative bg-white border border-orange-100 rounded-full p-6 shadow-soft">
          <AlertCircle className="h-16 w-16 text-orange-500" />
        </div>
      </div>

      <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight sm:text-5xl mb-3">
        Page Not Found
      </h1>
      
      <p className="text-base text-slate-500 max-w-md mb-8 leading-relaxed">
        We couldn&#39;t find the portal section or resource you were looking for. It might have been moved or doesn&#39;t exist on this cloud context.
      </p>

      <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center justify-center px-6 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 hover:scale-[1.02] active:scale-95 duration-300 shadow-sm"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Go Back
        </button>
        <button
          onClick={() => navigate("/portal")}
          className="inline-flex items-center justify-center px-6 py-3 rounded-2xl text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 hover:scale-[1.02] active:scale-95 duration-300 shadow-soft"
        >
          <Home className="mr-2 h-4 w-4" />
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
