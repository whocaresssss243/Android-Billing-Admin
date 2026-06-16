import "server-only";
import { adminDb } from "../firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { AuditLog, Result } from "../types";

export async function writeAudit(log: Omit<AuditLog, "id" | "timestamp">): Promise<void> {
  try {
    await adminDb.collection("audit_logs").add({
      ...log,
      timestamp: FieldValue.serverTimestamp(),
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
    // Don't throw for audit failure, but you might want to alert somewhere
  }
}

export async function listAudit(filters?: { targetUid?: string; actorUid?: string; limit?: number }): Promise<Result<AuditLog[]>> {
  try {
    let query: FirebaseFirestore.Query = adminDb.collection("audit_logs").orderBy("timestamp", "desc");
    
    if (filters?.targetUid) query = query.where("targetUid", "==", filters.targetUid);
    if (filters?.actorUid) query = query.where("actorUid", "==", filters.actorUid);
    
    query = query.limit(filters?.limit || 50);

    const snapshot = await query.get();
    
    const logs = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        timestamp: data.timestamp?.toMillis ? data.timestamp.toMillis() : Date.now(),
      } as AuditLog;
    });

    return { data: logs };
  } catch (error: any) {
    console.error("Error listing audit logs:", error);
    return { error: "Failed to fetch audit logs" };
  }
}
