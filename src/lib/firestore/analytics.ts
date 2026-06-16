import "server-only";
import { adminDb } from "../firebase/admin";
import { Result } from "../types";

export async function getFleetAnalytics(from?: number, to?: number): Promise<Result<any>> {
  try {
    // Note: We use live queries for now as a fallback. 
    // For wide ranges, a scheduled cloud function should write daily rollups to `analytics_fleet/{yyyymmdd}`. 
    // The UI should theoretically read those rollups for speed if `from` and `to` are wide.

    // 1. Tenants count
    let tQuery: FirebaseFirestore.Query = adminDb.collection("users");
    const tSnapshot = await tQuery.get(); 
    let allTenants = tSnapshot.docs.map(d => d.data());
    
    let totalTenants = allTenants.length;
    let newTenants = 0;
    
    const categoryMix: Record<string, number> = {};
    const tenantsJoinedPerWeek: Record<string, number> = {};

    allTenants.forEach(t => {
      const cat = t.category || "Uncategorized";
      categoryMix[cat] = (categoryMix[cat] || 0) + 1;
      
      const createdAt = t.createdAt;
      if (createdAt) {
         if ((!from || createdAt >= from) && (!to || createdAt <= to)) {
           newTenants++;
           
           // week bucket: just pick start of week
           const date = new Date(createdAt);
           date.setHours(0,0,0,0);
           date.setDate(date.getDate() - date.getDay()); // go to Sunday
           const weekKey = date.toISOString().split('T')[0];
           tenantsJoinedPerWeek[weekKey] = (tenantsJoinedPerWeek[weekKey] || 0) + 1;
         }
      }
    });

    // Subscriptions
    const subSnap = await adminDb.collection("subscriptions").where("status", "==", "ACTIVE").get();
    const payingTenants = subSnap.size;

    // 2. Orders & GMV
    let oQuery: FirebaseFirestore.Query = adminDb.collectionGroup("orders").where("status", "==", "COMPLETED");
    if (from) oQuery = oQuery.where("createdAt", ">=", from);
    if (to) oQuery = oQuery.where("createdAt", "<=", to);
    
    // Limits applied just to prevent excessive memory on huge scans in basic mode.
    // In real app we rely on rollups.
    const oSnap = await oQuery.limit(5000).get(); 

    let gmv = 0;
    let taxCollected = 0;
    let activeTenantIds = new Set<string>();
    const paymentSplit: Record<string, number> = {};
    const gmvPerDay: Record<string, number> = {};
    const ordersPerDay: Record<string, number> = {};
    const gmvPerTenant: Record<string, number> = {};

    oSnap.docs.forEach(doc => {
      const data = doc.data();
      const amount = data.totalAmount || 0;
      gmv += amount;
      taxCollected += (data.taxAmount || 0);

      const payMode = data.paymentMethod || "UNKNOWN";
      paymentSplit[payMode] = (paymentSplit[payMode] || 0) + 1;

      const tenantId = doc.ref.parent.parent?.id || "unknown";
      activeTenantIds.add(tenantId);
      gmvPerTenant[tenantId] = (gmvPerTenant[tenantId] || 0) + amount;

      if (data.createdAt) {
        let d = new Date(data.createdAt);
        // If range > 3 months, bucket by month instead for better charting? 
        // We'll bucket by day and let UI handle it, or bucket by day here.
        const dayKey = d.toISOString().split('T')[0];
        gmvPerDay[dayKey] = (gmvPerDay[dayKey] || 0) + amount;
        ordersPerDay[dayKey] = (ordersPerDay[dayKey] || 0) + 1;
      }
    });

    const activeTenantsCount = activeTenantIds.size;
    const ordersProcessed = oSnap.size;
    const avgOrderValue = ordersProcessed > 0 ? (gmv / ordersProcessed) : 0;

    // Sort top 10 tenants
    const topTenants = Object.entries(gmvPerTenant)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([uid, amount]) => {
        const t = allTenants.find(x => x.uid === uid || x.phone === uid || x.email === uid); // In users, doc.id is usually the uid. wait, allTenants object doesn't have id unless we map it.
        return { uid, amount };
      });
      
    // Fix top tenants info by mapping actual names
    const topTenantsRich = topTenants.map(t => {
       const userDoc = tSnapshot.docs.find(d => d.id === t.uid);
       const uData = userDoc?.data();
       return {
         uid: t.uid,
         name: uData?.email || uData?.phone || t.uid,
         amount: t.amount
       }
    });

    // 3. Expenses
    let eQuery: FirebaseFirestore.Query = adminDb.collectionGroup("expenses");
    if (from) eQuery = eQuery.where("createdAt", ">=", from);
    if (to) eQuery = eQuery.where("createdAt", "<=", to);
    
    // Fallback limit
    const eSnap = await eQuery.limit(5000).get();
    let totalExpenses = 0;
    eSnap.docs.forEach(doc => {
      totalExpenses += (doc.data().amount || 0);
    });

    // 4. Products (cross-tenant collectionGroup)
    let pQuery: FirebaseFirestore.Query = adminDb.collectionGroup("products").where("isDeleted", "==", false);
    const pSnap = await pQuery.limit(5000).get();
    const totalProducts = pSnap.size;

    return { 
      data: {
        totalTenants,
        newTenants,
        activeTenants: activeTenantsCount,
        payingTenants,
        gmv,
        taxCollected,
        ordersProcessed,
        avgOrderValue,
        totalExpenses,
        totalProducts,
        paymentSplit,
        gmvPerDay,
        ordersPerDay,
        tenantsJoinedPerWeek,
        categoryMix,
        topTenants: topTenantsRich
      } 
    };
  } catch (error: any) {
    console.error("getFleetAnalytics error:", error);
    return { error: "Failed to get fleet analytics" };
  }
}
