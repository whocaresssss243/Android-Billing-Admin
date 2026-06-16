"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.watchTenantExpenses = exports.watchTenantProducts = exports.watchTenantOrders = exports.dailyAnalyticsRollup = void 0;
const scheduler_1 = require("firebase-functions/v2/scheduler");
const firestore_1 = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
function getYYYYMMDD(timestamp) {
    const d = new Date(timestamp);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    return `${yyyy}${mm}${dd}`;
}
/**
 * Scheduled (Nightly) Analytics Rollup Function (v2 schedule).
 * Triggers nightly at 2:00 AM UTC to aggregate metrics across all active dates.
 * It reads all orders and expenses (collectionGroup) to build historical/yesterday rollups
 * to guarantee that any manual seeds or test runs are perfectly rolled up.
 */
exports.dailyAnalyticsRollup = (0, scheduler_1.onSchedule)("0 2 * * *", async (event) => {
    try {
        console.log("Starting scheduled analytics rollup of orders and expenses...");
        // Fetch all orders in the system
        const ordersSnapshot = await db.collectionGroup("orders").get();
        // Fetch all expenses in the system
        const expensesSnapshot = await db.collectionGroup("expenses").get();
        // Map to hold aggregated data by date (yyyymmdd) -> tenant (uid) -> TenantDayData
        const rollups = {};
        // 1. Process orders
        ordersSnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const status = String(data.status || "").toUpperCase();
            const isCompleted = data.isCompleted === true || status === "COMPLETED";
            // Aggregate all orders, but keep GMV, tax, paymentSplit, topItems based only on COMPLETED
            const orderCreatedAt = Number(data.createdAt || Date.now());
            const yyyymmdd = getYYYYMMDD(orderCreatedAt);
            const pathParts = doc.ref.path.split("/");
            const uid = pathParts[1]; // users/{uid}/orders/{orderId}
            if (!uid)
                return;
            if (!rollups[yyyymmdd])
                rollups[yyyymmdd] = {};
            if (!rollups[yyyymmdd][uid]) {
                rollups[yyyymmdd][uid] = {
                    gmv: 0,
                    ordersCount: 0,
                    tax: 0,
                    paymentSplit: {},
                    topItems: {},
                    expenses: 0,
                };
            }
            if (isCompleted) {
                const totalAmount = Number(data.totalAmount || 0);
                const taxAmount = Number(data.taxAmount || 0);
                const paymentMethod = String(data.paymentMethod || "UNKNOWN").trim();
                rollups[yyyymmdd][uid].gmv += totalAmount;
                rollups[yyyymmdd][uid].ordersCount += 1;
                rollups[yyyymmdd][uid].tax += taxAmount;
                rollups[yyyymmdd][uid].paymentSplit[paymentMethod] =
                    (rollups[yyyymmdd][uid].paymentSplit[paymentMethod] || 0) + totalAmount;
                const items = data.items || [];
                if (Array.isArray(items)) {
                    items.forEach((item) => {
                        const name = String(item.name || item.productName || "Unknown Product").trim();
                        const quantity = Number(item.quantity || item.qty || 1);
                        const price = Number(item.price || item.rate || 0);
                        const amount = Number(item.amount || price * quantity || 0);
                        if (!rollups[yyyymmdd][uid].topItems[name]) {
                            rollups[yyyymmdd][uid].topItems[name] = { name, quantity: 0, amount: 0 };
                        }
                        rollups[yyyymmdd][uid].topItems[name].quantity += quantity;
                        rollups[yyyymmdd][uid].topItems[name].amount += amount;
                    });
                }
            }
        });
        // 2. Process expenses
        expensesSnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const expenseCreatedAt = Number(data.createdAt || Date.now());
            const yyyymmdd = getYYYYMMDD(expenseCreatedAt);
            const pathParts = doc.ref.path.split("/");
            const uid = pathParts[1]; // users/{uid}/expenses/{expenseId}
            if (!uid)
                return;
            if (!rollups[yyyymmdd])
                rollups[yyyymmdd] = {};
            if (!rollups[yyyymmdd][uid]) {
                rollups[yyyymmdd][uid] = {
                    gmv: 0,
                    ordersCount: 0,
                    tax: 0,
                    paymentSplit: {},
                    topItems: {},
                    expenses: 0,
                };
            }
            const amount = Number(data.amount || 0);
            rollups[yyyymmdd][uid].expenses += amount;
        });
        // 3. Write rollups to Firestore
        for (const yyyymmdd of Object.keys(rollups)) {
            const dayData = rollups[yyyymmdd];
            let fleetGmv = 0;
            let fleetOrdersCount = 0;
            let fleetTax = 0;
            let fleetExpenses = 0;
            const fleetPaymentSplit = {};
            const fleetTopItemsMap = {};
            for (const uid of Object.keys(dayData)) {
                const tenantData = dayData[uid];
                // Format tenant-specific top items as an array sorted descending by quantity
                const sortedTopItems = Object.values(tenantData.topItems)
                    .sort((a, b) => b.quantity - a.quantity)
                    .slice(0, 10);
                // Write tenant-specific rollup document
                // Path: analytics_daily/{yyyymmdd}/tenants/{uid}
                await db
                    .collection("analytics_daily")
                    .doc(yyyymmdd)
                    .collection("tenants")
                    .doc(uid)
                    .set({
                    gmv: tenantData.gmv,
                    ordersCount: tenantData.ordersCount,
                    tax: tenantData.tax,
                    paymentSplit: tenantData.paymentSplit,
                    topItems: sortedTopItems,
                    expenses: tenantData.expenses,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                }, { merge: true });
                // Aggregate for fleet rollup
                fleetGmv += tenantData.gmv;
                fleetOrdersCount += tenantData.ordersCount;
                fleetTax += tenantData.tax;
                fleetExpenses += tenantData.expenses;
                // Merge payment splits
                for (const [pm, amt] of Object.entries(tenantData.paymentSplit)) {
                    fleetPaymentSplit[pm] = (fleetPaymentSplit[pm] || 0) + amt;
                }
                // Merge top items across all tenants for fleet
                for (const item of Object.values(tenantData.topItems)) {
                    if (!fleetTopItemsMap[item.name]) {
                        fleetTopItemsMap[item.name] = { name: item.name, quantity: 0, amount: 0 };
                    }
                    fleetTopItemsMap[item.name].quantity += item.quantity;
                    fleetTopItemsMap[item.name].amount += item.amount;
                }
            }
            // Format fleet top items as sorted array
            const fleetSortedTopItems = Object.values(fleetTopItemsMap)
                .sort((a, b) => b.quantity - a.quantity)
                .slice(0, 10);
            // Write fleet rollup document
            // Path: analytics_fleet/{yyyymmdd}
            await db
                .collection("analytics_fleet")
                .doc(yyyymmdd)
                .set({
                date: yyyymmdd,
                gmv: fleetGmv,
                ordersCount: fleetOrdersCount,
                ordersProcessed: fleetOrdersCount, // Compatibility support
                tax: fleetTax,
                taxCollected: fleetTax, // Compatibility support
                expenses: fleetExpenses,
                paymentSplit: fleetPaymentSplit,
                topItems: fleetSortedTopItems,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
            // Also support building legacy compatible analytics_daily documents
            await db
                .collection("analytics_daily")
                .doc(yyyymmdd)
                .set({
                date: yyyymmdd,
                gmv: fleetGmv,
                taxCollected: fleetTax,
                ordersProcessed: fleetOrdersCount,
                expenses: fleetExpenses,
                paymentSplit: fleetPaymentSplit,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
        console.log("Successfully completed scheduled analytics nightly rollups.");
    }
    catch (error) {
        console.error("Error executing scheduled analytics nightly rollups:", error);
    }
});
/**
 * Helper to update tenant metadata on document write.
 */
async function recordTenantActivityFreshness(uid, docData) {
    try {
        const timestampMs = Date.now();
        // Retrieve App Version info if sent by the client (appVersion/versionName/lastSeenAppVersion)
        const appVersion = docData.appVersion ||
            docData.versionName ||
            docData.lastSeenAppVersion ||
            null;
        const payload = {
            lastBackupAt: timestampMs,
            lastSeenAt: timestampMs,
        };
        if (appVersion) {
            payload.lastSeenAppVersion = String(appVersion);
        }
        // Upsert metadata changes to central directory
        await db.collection("tenant_admin").doc(uid).set(payload, { merge: true });
        console.log(`Logged sync activity for tenant ID: ${uid}. BackupFreshness: ${new Date(timestampMs).toISOString()}, Version: ${appVersion}`);
    }
    catch (error) {
        console.error(`Failed to register sync activity freshness for tenant ID: ${uid}:`, error);
    }
}
/**
 * Backup Freshness triggers:
 * Listens to writes under orders subcollection, products subcollection, or expenses subcollection.
 * Updates tenant_admin/{uid}.lastBackupAt and lastSeenAppVersion.
 */
exports.watchTenantOrders = (0, firestore_1.onDocumentWritten)("users/{uid}/orders/{orderId}", async (event) => {
    const uid = event.params.uid;
    if (!uid)
        return;
    const change = event.data;
    if (!change)
        return;
    const data = change.after.exists ? change.after.data() : change.before.data();
    if (data) {
        await recordTenantActivityFreshness(uid, data);
    }
});
exports.watchTenantProducts = (0, firestore_1.onDocumentWritten)("users/{uid}/products/{productId}", async (event) => {
    const uid = event.params.uid;
    if (!uid)
        return;
    const change = event.data;
    if (!change)
        return;
    const data = change.after.exists ? change.after.data() : change.before.data();
    if (data) {
        await recordTenantActivityFreshness(uid, data);
    }
});
exports.watchTenantExpenses = (0, firestore_1.onDocumentWritten)("users/{uid}/expenses/{expenseId}", async (event) => {
    const uid = event.params.uid;
    if (!uid)
        return;
    const change = event.data;
    if (!change)
        return;
    const data = change.after.exists ? change.after.data() : change.before.data();
    if (data) {
        await recordTenantActivityFreshness(uid, data);
    }
});
//# sourceMappingURL=index.js.map