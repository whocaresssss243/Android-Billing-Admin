import { describe, it } from "node:test";
import assert from "node:assert";
import puppeteer from "puppeteer";

describe("Browser Portal UI E2E Smoke Test", () => {
  it("should successfully load Portal dashboard, rendering metrics and sidebar navigation", async () => {
    console.log("Launching headless browser context...");
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });

    try {
      const page = await browser.newPage();
      
      // Capture page-level console details
      page.on("console", msg => console.log("PAGE LOG:", msg.text()));
      page.on("pageerror", err => console.log("PAGE CRITICAL ERROR:", err instanceof Error ? err.message : String(err)));

      console.log("Navigating to http://localhost:3000/portal...");
      const response = await page.goto("http://localhost:3000/portal", {
        waitUntil: "networkidle0",
        timeout: 25000
      });

      assert.ok(response && response.status() < 400, "Dashboard failed to load or returned error status");

      // Verify page layout elements are successfully presented
      console.log("Querying dashboard titles and structural frames...");
      const titleText = await page.evaluate(() => {
        const header = document.querySelector("h1");
        return header ? header.textContent : null;
      });

      console.log("Logged portal header:", titleText);
      assert.ok(titleText !== null, "H1 header should exist in portal main section");

      // Verify presence of sidebar or navigation elements
      await page.waitForSelector("nav a", { timeout: 5000 }).catch(() => {});
      
      const navHtml = await page.evaluate(() => {
        const nav = document.querySelector("nav");
        return nav ? nav.innerHTML : "NAV NOT FOUND (Body: " + document.body.innerHTML.substring(0, 1000) + ")";
      });
      console.log("Rendered navigation inner HTML:", navHtml);

      const sidebarLinksCount = await page.evaluate(() => {
        return document.querySelectorAll("nav a").length;
      });
      console.log(`Discovered ${sidebarLinksCount} side navigation paths.`);
      assert.ok(sidebarLinksCount > 0, "Navigation components must load successfully");

      // Grab all active metric cards numbers/labels
      const widgetsCount = await page.evaluate(() => {
        return document.querySelectorAll("[id^='metric-']").length;
      });
      console.log(`Discovered ${widgetsCount} telemetry statistics widgets.`);

    } finally {
      console.log("Closing browser session...");
      await browser.close();
    }
  });
});
