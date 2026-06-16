import "server-only";
import { adminDb } from "../firebase/admin";
import { Result, Tenant } from "../types";

export async function listTenants({
  search,
  category,
  cursor,
  limit = 20,
}: {
  search?: string;
  category?: string;
  cursor?: FirebaseFirestore.DocumentSnapshot;
  limit?: number;
}): Promise<Result<{ tenants: Tenant[]; lastDoc?: FirebaseFirestore.DocumentSnapshot }>> {
  try {
    let query: FirebaseFirestore.Query = adminDb.collection("users");

    if (category) {
      query = query.where("category", "==", category);
    }
    
    // Simple descending order of creations
    query = query.orderBy("createdAt", "desc").limit(limit);

    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();

    const tenants: Tenant[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      const tenant: Tenant = {
        uid: doc.id,
        phone: data.phone,
        email: data.email,
        category: data.category,
        createdAt: data.createdAt,
      };

      // Since the acceptance criteria explicitly asked to join `subscriptions/{uid}`
      // and `tenant_admin/{uid}`.
      const subDoc = await adminDb.collection("subscriptions").doc(doc.id).get();
      if (subDoc.exists) tenant.subscription = subDoc.data();

      const adminDoc = await adminDb.collection("tenant_admin").doc(doc.id).get();
      if (adminDoc.exists) tenant.adminContext = adminDoc.data();

      tenants.push(tenant);
    }

    return { 
      data: { 
        tenants,
        lastDoc: snapshot.docs[snapshot.docs.length - 1],
      }
    };
  } catch (error: any) {
    console.error("listTenants error:", error);
    return { error: "Failed to list tenants" };
  }
}

export async function getTenant(uid: string): Promise<Result<Tenant>> {
  try {
    const doc = await adminDb.collection("users").doc(uid).get();
    if (!doc.exists) {
      return { error: "Tenant not found" };
    }

    const data = doc.data() || {};
    const tenant: Tenant = {
      uid: doc.id,
      phone: data.phone,
      email: data.email,
      category: data.category,
      createdAt: data.createdAt,
    };

    const subDoc = await adminDb.collection("subscriptions").doc(uid).get();
    if (subDoc.exists) tenant.subscription = subDoc.data();

    const adminDoc = await adminDb.collection("tenant_admin").doc(uid).get();
    if (adminDoc.exists) tenant.adminContext = adminDoc.data();

    return { data: tenant };
  } catch (error: any) {
    console.error("getTenant error:", error);
    return { error: "Failed to fetch tenant" };
  }
}
