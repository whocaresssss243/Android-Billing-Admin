import "server-only";
import { adminDb } from "../firebase/admin";
import { Result } from "../types";

export interface Plan {
  id: string;
  name: string;
  priceMonthly: number;
  currency: string;
  features: {
    maxProducts?: number;
    cloudBackup?: boolean;
    voiceAI?: boolean;
    appointments?: boolean;
    [key: string]: any;
  };
  isActive: boolean;
}

export async function listPlans(): Promise<Result<Plan[]>> {
  try {
    const snapshot = await adminDb.collection("plans").where("isActive", "==", true).get();
    const plans = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Plan));
    return { data: plans };
  } catch (error: any) {
    console.error("listPlans error:", error);
    return { error: "Failed to list plans" };
  }
}

export async function listAllPlans(): Promise<Result<Plan[]>> {
  try {
    const snapshot = await adminDb.collection("plans").get();
    const plans = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Plan));
    return { data: plans };
  } catch (error: any) {
    console.error("listAllPlans error:", error);
    return { error: "Failed to list all plans" };
  }
}

export async function createPlan(plan: Omit<Plan, "id">): Promise<Result<string>> {
  try {
    const doc = await adminDb.collection("plans").add(plan);
    return { data: doc.id };
  } catch (error: any) {
    console.error("createPlan error:", error);
    return { error: "Failed to create plan" };
  }
}

export async function updatePlan(id: string, updates: Partial<Plan>): Promise<Result<void>> {
  try {
    await adminDb.collection("plans").doc(id).update(updates);
    return { data: undefined };
  } catch (error: any) {
    console.error("updatePlan error:", error);
    return { error: "Failed to update plan" };
  }
}
