import React from "react";
import { cn } from "../../lib/utils";

interface CurrencyTextProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  amount?: number;
  currency?: string;
  decimals?: number;
  className?: string;
}

export function CurrencyText({ amount = 0, currency = "INR", decimals = 2, className, ...props }: CurrencyTextProps) {
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);

  return (
    <span className={cn("font-medium tracking-tight", className)} {...props}>
      {formatted}
    </span>
  );
}
