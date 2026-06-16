import "server-only";
import { adminDb } from "../firebase/admin";
import { Result } from "../types";

export async function listTenantCustomers(uid: string): Promise<Result<any[]>> {
  try {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("customers")
      .get();
    const customers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { data: customers };
  } catch (error: any) {
    console.error("listTenantCustomers error:", error);
    return { error: `Failed to list customers: ${error.message}` };
  }
}

export async function listTenantStaff(uid: string): Promise<Result<any[]>> {
  try {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("staff")
      .get();
    const staff = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { data: staff };
  } catch (error: any) {
    console.error("listTenantStaff error:", error);
    return { error: `Failed to list staff: ${error.message}` };
  }
}

export async function listTenantAddons(uid: string): Promise<Result<any[]>> {
  try {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("addons")
      .get();
    const addons = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { data: addons };
  } catch (error: any) {
    console.error("listTenantAddons error:", error);
    return { error: `Failed to list addons: ${error.message}` };
  }
}

export async function listTenantVariations(uid: string): Promise<Result<any[]>> {
  try {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("variations")
      .get();
    const variations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { data: variations };
  } catch (error: any) {
    console.error("listTenantVariations error:", error);
    return { error: `Failed to list variations: ${error.message}` };
  }
}

export async function listTenantLedger(uid: string): Promise<Result<any[]>> {
  try {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("ledger")
      .get();
    const ledger = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { data: ledger };
  } catch (error: any) {
    console.error("listTenantLedger error:", error);
    return { error: `Failed to list ledger: ${error.message}` };
  }
}
