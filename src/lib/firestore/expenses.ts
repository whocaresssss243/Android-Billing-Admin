import "server-only";
import { adminDb } from "../firebase/admin";
import { Result, TenantExpense } from "../types";

export async function listTenantExpenses(
  uid: string,
  cursor?: FirebaseFirestore.DocumentSnapshot,
  limit = 50
): Promise<Result<{ expenses: TenantExpense[]; lastDoc?: FirebaseFirestore.DocumentSnapshot }>> {
  try {
    let query: FirebaseFirestore.Query = adminDb
      .collection("users")
      .doc(uid)
      .collection("expenses")
      .orderBy("createdAt", "desc")
      .limit(limit);

    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();

    const expenses = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        title: data.title,
        amount: data.amount,
        category: data.category,
        note: data.note,
        createdAt: data.createdAt,
      } as TenantExpense;
    });

    return { 
      data: {
        expenses,
        lastDoc: snapshot.docs[snapshot.docs.length - 1],
      }
    };
  } catch (error: any) {
    console.error("listTenantExpenses error:", error);
    return { error: "Failed to list tenant expenses" };
  }
}
