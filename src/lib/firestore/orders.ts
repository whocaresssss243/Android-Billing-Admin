import "server-only";
import { adminDb } from "../firebase/admin";
import { Result, TenantOrder } from "../types";

export async function listTenantOrders(
  uid: string, 
  {
    status,
    from,
    to,
    cursor,
    limit = 50
  }: {
    status?: string;
    from?: number;
    to?: number;
    cursor?: FirebaseFirestore.DocumentSnapshot;
    limit?: number;
  }
): Promise<Result<{ orders: TenantOrder[]; lastDoc?: FirebaseFirestore.DocumentSnapshot }>> {
  try {
    let query: FirebaseFirestore.Query = adminDb
      .collection("users")
      .doc(uid)
      .collection("orders");

    if (status) {
      query = query.where("status", "==", status);
    }
    
    if (from) {
      query = query.where("createdAt", ">=", from);
    }
    
    if (to) {
      query = query.where("createdAt", "<=", to);
    }

    query = query.orderBy("createdAt", "desc").limit(limit);

    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();

    const orders = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        displayId: data.displayId,
        subtotal: data.subtotal,
        taxAmount: data.taxAmount,
        discountAmount: data.discountAmount,
        totalAmount: data.totalAmount,
        paymentMethod: data.paymentMethod,
        status: data.status,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        tableName: data.tableName,
        staffName: data.staffName,
        items: data.items || [],
        createdAt: data.createdAt,
      } as TenantOrder;
    });

    return { 
      data: {
        orders,
        lastDoc: snapshot.docs[snapshot.docs.length - 1],
      }
    };
  } catch (error: any) {
    console.error("listTenantOrders error:", error);
    return { error: "Failed to list tenant orders" };
  }
}

export async function listAllOrders({
  status,
  from,
  to,
  cursor,
  limit = 50
}: {
  status?: string;
  from?: number;
  to?: number;
  cursor?: FirebaseFirestore.DocumentSnapshot;
  limit?: number;
}): Promise<Result<{ orders: TenantOrder[]; lastDoc?: FirebaseFirestore.DocumentSnapshot }>> {
  try {
    let query: FirebaseFirestore.Query = adminDb.collectionGroup("orders");

    if (status) {
      query = query.where("status", "==", status);
    }
    
    if (from) {
      query = query.where("createdAt", ">=", from);
    }
    
    if (to) {
      query = query.where("createdAt", "<=", to);
    }
    
    query = query.orderBy("createdAt", "desc").limit(limit);

    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();

    const orders = snapshot.docs.map(doc => {
      const data = doc.data();
      // To get the tenantUid from a collectionGroup query, we look at the parent user doc path.
      // e.g. users/{tenantUid}/orders/{orderId}
      const parentRef = doc.ref.parent.parent; 
      const tenantUid = parentRef?.id || "unknown";

      return {
        id: doc.id,
        displayId: data.displayId,
        subtotal: data.subtotal,
        taxAmount: data.taxAmount,
        discountAmount: data.discountAmount,
        totalAmount: data.totalAmount,
        paymentMethod: data.paymentMethod,
        status: data.status,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        tableName: data.tableName,
        staffName: data.staffName,
        items: data.items || [],
        createdAt: data.createdAt,
        tenantUid,
      } as TenantOrder;
    });

    return { 
      data: {
        orders,
        lastDoc: snapshot.docs[snapshot.docs.length - 1],
      }
    };
  } catch (error: any) {
    console.error("listAllOrders error:", error);
    return { error: "Failed to list all orders" };
  }
}
