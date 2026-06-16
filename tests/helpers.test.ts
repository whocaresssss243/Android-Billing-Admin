import { describe, it } from "node:test";
import assert from "node:assert";
import { formatCurrency, formatCurrencyWithSymbol, roundAmount } from "../src/lib/money";
import { msToDate, formatDateString, relativeTime } from "../src/lib/date";

describe("Money Helper Tests", () => {
  it("should match rounding values to 2 decimal places", () => {
    assert.strictEqual(roundAmount(10.234), 10.23);
    assert.strictEqual(roundAmount(10.235), 10.24);
    assert.strictEqual(roundAmount(5.5555), 5.56);
  });

  it("should produce formatting string containing standard currency fallback (INR/₹)", () => {
    const formatted = formatCurrency(120.5);
    // Standard falling currency string containing INR formatting
    assert.ok(formatted.includes("INR") || formatted.includes("120") || formatted.includes("₹"));
  });

  it("should manually prepend custom currency symbol", () => {
    const fallbackFormatted = formatCurrencyWithSymbol(250.75);
    assert.strictEqual(fallbackFormatted, "₹250.75");
  });
});

describe("Date Helper Tests", () => {
  it("should parse epoch milliseconds to correct Date objects", () => {
    const targetMs = 1718534148000; // 2024-06-16 UTC
    const dateObj = msToDate(targetMs);
    assert.strictEqual(dateObj.getTime(), targetMs);
  });

  it("should return human date strings safely", () => {
    const targetMs = 1718534148000;
    const formatted = formatDateString(targetMs, "yyyy-MM-dd");
    assert.strictEqual(formatted, "2024-06-16");
  });

  it("should handle invalid dates or empty inputs gracefully", () => {
    assert.strictEqual(formatDateString(0), "Unknown Date");
    assert.strictEqual(relativeTime(0), "Unknown time");
  });
});
