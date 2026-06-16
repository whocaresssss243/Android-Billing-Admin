// We typically use import.meta.env on the client and process.env on the server.
// Fallback logic for isomorphic usability where possible.

function getCurrencyCode(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_APP_CURRENCY) {
    return import.meta.env.VITE_APP_CURRENCY;
  }
  if (typeof process !== 'undefined' && process.env && process.env.APP_CURRENCY) {
    return process.env.APP_CURRENCY;
  }
  return "INR";
}

function getCurrencySymbol(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_APP_CURRENCY_SYMBOL) {
    return import.meta.env.VITE_APP_CURRENCY_SYMBOL;
  }
  if (typeof process !== 'undefined' && process.env && process.env.APP_CURRENCY_SYMBOL) {
    return process.env.APP_CURRENCY_SYMBOL;
  }
  return "₹";
}

export function formatCurrency(amount: number): string {
  const code = getCurrencyCode();
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: code,
  }).format(amount);
}

export function formatCurrencyWithSymbol(amount: number): string {
  const symbol = getCurrencySymbol();
  return `${symbol}${amount.toFixed(2)}`;
}

export function roundAmount(amount: number): number {
  return Math.round(amount * 100) / 100;
}
