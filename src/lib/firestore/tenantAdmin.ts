import "server-only";
import { adminDb } from "../firebase/admin";
import { Result } from "../types";

export interface TenantAdminContext {
  id?: string;
  disableReason?: string;
  isDisabled?: boolean;
  lastBackupAt?: number;
  lastSeenAppVersion?: string;
  lastSeenAt?: number;
  notes?: string;
  isFlagged?: boolean;
  tags?: string[];
}

export async function getTenantAdmin(uid: string): Promise<Result<TenantAdminContext | null>> {
  try {
    const doc = await adminDb.collection("tenant_admin").doc(uid).get();
    if (!doc.exists) return { data: null };
    return { data: { id: doc.id, ...doc.data() } as TenantAdminContext };
  } catch (error: any) {
    console.error("getTenantAdmin error:", error);
    return { error: "Failed to get tenant admin context" };
  }
}

export async function setTenantAdmin(uid: string, ctx: Partial<TenantAdminContext>): Promise<Result<void>> {
  try {
    await adminDb.collection("tenant_admin").doc(uid).set(ctx, { merge: true });
    return { data: undefined };
  } catch (error: any) {
    console.error("setTenantAdmin error:", error);
    return { error: "Failed to set tenant admin context" };
  }
}
