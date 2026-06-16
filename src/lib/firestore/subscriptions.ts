import "server-only";
import { adminDb } from "../firebase/admin";
import { Result } from "../types";

export interface Subscription {
  id?: string;
  planId: string;
  status: string; // "trialing", "active", "past_due", "canceled"
  trialEndsAt?: number | null;
  currentPeriodEnd?: number | null;
  cancelAtPeriodEnd?: boolean;
  features?: Record<string, any>;
}

export async function getSubscription(uid: string): Promise<Result<Subscription | null>> {
  try {
    const doc = await adminDb.collection("subscriptions").doc(uid).get();
    if (!doc.exists) return { data: null };
    return { data: { id: doc.id, ...doc.data() } as Subscription };
  } catch (error: any) {
    console.error("getSubscription error:", error);
    return { error: "Failed to get subscription" };
  }
}

export async function setSubscription(uid: string, sub: Partial<Subscription>): Promise<Result<void>> {
  try {
    await adminDb.collection("subscriptions").doc(uid).set(sub, { merge: true });
    return { data: undefined };
  } catch (error: any) {
    console.error("setSubscription error:", error);
    return { error: "Failed to set subscription" };
  }
}

export async function updateSubscriptionAndEntitlements(
  uid: string,
  subUpdates: Partial<Subscription>
): Promise<Result<void>> {
  try {
    const existingResult = await getSubscription(uid);
    let existingSub = existingResult.data || { planId: "free", status: "trialing" };
    
    const mergedSub = { ...existingSub, ...subUpdates } as Subscription;

    // Fetch plan details to calculate effective features / entitlements
    let planId = mergedSub.planId || "free";
    let planFeatures = {
      maxProducts: 20, // default limit for free
      cloudBackup: false,
      voiceAI: false,
      appointments: false
    };

    if (planId !== "free") {
      const planDoc = await adminDb.collection("plans").doc(planId).get();
      if (planDoc.exists) {
        const planData = planDoc.data();
        if (planData?.features) {
          planFeatures = { ...planFeatures, ...planData.features };
        }
      }
    }

    // Determine the user's effective entitlements based on their subscription status
    const isActiveOrTrialing = mergedSub.status === "active" || mergedSub.status === "trialing";
    const effectiveFeatures = isActiveOrTrialing 
      ? planFeatures 
      : { maxProducts: 10, cloudBackup: false, voiceAI: false, appointments: false }; // restrictive defaults on canceled/past_due

    // Add features to the subscription write
    mergedSub.features = effectiveFeatures;

    // Remove undefined values to prevent Firestore error
    const cleanSub: any = {};
    Object.keys(mergedSub).forEach(key => {
      const val = (mergedSub as any)[key];
      if (val !== undefined) {
        cleanSub[key] = val;
      }
    });

    // Write to subscriptions/{uid}
    await adminDb.collection("subscriptions").doc(uid).set(cleanSub, { merge: true });

    // Write to users/{uid}.entitlements
    // TODO: The Android app must start reading this entitlements map to enable/disable features locally!
    await adminDb.collection("users").doc(uid).set({
      entitlements: effectiveFeatures
    }, { merge: true });

    return { data: undefined };
  } catch (error: any) {
    console.error("updateSubscriptionAndEntitlements error:", error);
    return { error: `Failed to update subscription & entitlements: ${error.message}` };
  }
}
