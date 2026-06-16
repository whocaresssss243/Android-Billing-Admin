import "dotenv/config";
import * as admin from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// Initialize using the same logic as our server block, but for a standalone script
function initializeAdmin() {
  if (admin.getApps().length > 0) return admin.getApp();
  
  const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
  const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  let credential;
  if (serviceAccountEnv) {
    credential = admin.cert(JSON.parse(serviceAccountEnv));
  } else if (credentialPath) {
     // uses GOOGLE_APPLICATION_CREDENTIALS
    credential = admin.applicationDefault();
  } else {
    credential = admin.applicationDefault(); // Fallback
  }

  return admin.initializeApp({
    credential,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'androidbilling-f801b'
  });
}

async function seedAdmins() {
  console.log("=== Seeding Admins ===");
  const app = initializeAdmin();
  const auth = getAuth(app);
  const db = getFirestore(app);

  const allowlistEnv = process.env.ADMIN_ALLOWLIST || "";
  if (!allowlistEnv) {
    console.error("No ADMIN_ALLOWLIST found in environment variables.");
    process.exit(1);
  }

  const emails = allowlistEnv.split(",").map(e => e.trim()).filter(Boolean);
  
  for (const email of emails) {
    try {
      console.log(`Processing ${email}...`);
      const userRecord = await auth.getUserByEmail(email);
      
      // Set custom claims
      await auth.setCustomUserClaims(userRecord.uid, {
        admin: true,
        role: "superadmin"
      });
      console.log(`✅ Set custom claims for ${email}`);

      // Write to admins/ collection
      await db.collection("admins").doc(userRecord.uid).set({
        uid: userRecord.uid,
        email: userRecord.email,
        role: "superadmin",
        isActive: true,
        createdAt: Date.now()
      }, { merge: true });
      console.log(`✅ Updated admins/${userRecord.uid} document`);
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        console.warn(`⚠️ User not found in Firebase Auth: ${email}. Please create the user first.`);
      } else {
        console.error(`❌ Error processing ${email}:`, error);
      }
    }
  }

  console.log("=== Seeding Complete ===");
  process.exit(0);
}

seedAdmins();
