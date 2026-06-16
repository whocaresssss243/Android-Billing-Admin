import "dotenv/config";
import * as admin from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function initializeAdmin() {
  if (admin.getApps().length > 0) return admin.getApp();
  
  const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
  const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  let credential;
  if (serviceAccountEnv) {
    credential = admin.cert(JSON.parse(serviceAccountEnv));
  } else if (credentialPath) {
    credential = admin.applicationDefault();
  } else {
    credential = admin.applicationDefault(); // Fallback
  }

  return admin.initializeApp({
    credential,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'androidbilling-f801b'
  });
}

async function seedTestData() {
  console.log("=== Seeding Emulator/Firestore Test Data ===");
  const app = initializeAdmin();
  const db = getFirestore(app);

  const tenants = [
    {
      uid: "tenant_cafe",
      email: "cafe@test.com",
      phone: "+919876543210",
      category: "Food & Beverage",
      createdAt: Date.now() - 15 * 24 * 60 * 60 * 1000,
    },
    {
      uid: "tenant_grocery",
      email: "grocery@test.com",
      phone: "+919876543211",
      category: "Grocery",
      createdAt: Date.now() - 45 * 24 * 60 * 60 * 1000,
    }
  ];

  for (const tenant of tenants) {
    console.log(`Seeding tenant ${tenant.uid}...`);
    // Seed user doc
    await db.collection("users").doc(tenant.uid).set({
      phone: tenant.phone,
      email: tenant.email,
      category: tenant.category,
      createdAt: tenant.createdAt,
    });

    // Seed phone lookups
    await db.collection("user_phones").doc(tenant.phone).set({
      email: tenant.email
    });

    // Seed tenant_admin
    await db.collection("tenant_admin").doc(tenant.uid).set({
      notes: "Local emulator test merchant. Subject to high operational volumes.",
      isFlagged: false,
      lastBackupAt: Date.now() - 2 * 24 * 60 * 60 * 1000,
      lastSeenAppVersion: "3.2.1-v6",
    });

    // Seed subscription and entitlements
    await db.collection("subscriptions").doc(tenant.uid).set({
      planId: "growth_tier_monthly",
      status: "active",
      billingPeriod: "monthly",
      currentPeriodEnd: Date.now() + 15 * 24 * 60 * 60 * 1000,
      features: ["loyalty", "multi_terminal", "inventory"],
      limits: { terminals: 5 },
    });

    // Seed Products
    const products = [
      { id: "prod_coffee", name: "Cappuccino Espresso", price: 180.0, trackStock: true, minStock: 25 },
      { id: "prod_cookie", name: "Chocolate Chip Cookie", price: 90.0, trackStock: true, minStock: 10 },
      { id: "prod_cake", name: "Strawberry Shortcake Slice", price: 220.0, trackStock: false }
    ];

    for (const p of products) {
      await db.collection("users").doc(tenant.uid).collection("products").doc(p.id).set(p);
    }

    // Seed Orders
    const orders = [
      {
        id: "order_1",
        totalAmount: 400.0,
        taxAmount: 36.0,
        paymentMethod: "UPI",
        createdAt: Date.now() - 3 * 60 * 60 * 1000,
        isCompleted: true,
      },
      {
        id: "order_2",
        totalAmount: 220.0,
        taxAmount: 19.8,
        paymentMethod: "Cash",
        createdAt: Date.now() - 1 * 60 * 60 * 1000,
        isCompleted: true,
      }
    ];

    for (const o of orders) {
      await db.collection("users").doc(tenant.uid).collection("orders").doc(o.id).set(o);
    }

    // Seed Expenses
    const expenses = [
      {
        id: "exp_1",
        amount: 500.0,
        category: "Rent",
        createdAt: Date.now() - 12 * 24 * 60 * 60 * 1000,
      }
    ];
    for (const ex of expenses) {
      await db.collection("users").doc(tenant.uid).collection("expenses").doc(ex.id).set(ex);
    }
  }

  // Seed standard plans
  console.log("Seeding reference subscription plans...");
  await db.collection("plans").doc("starter_tier_monthly").set({
    name: "Starter Monthly",
    priceMonthly: 499.0,
    priceYearly: 4990.0,
    features: ["basic_billing", "reports"],
    limits: { terminals: 1 },
  });
  await db.collection("plans").doc("growth_tier_monthly").set({
    name: "Growth Monthly",
    priceMonthly: 999.0,
    priceYearly: 9990.0,
    features: ["loyalty", "multi_terminal", "inventory"],
    limits: { terminals: 5 },
  });

  console.log("✅ Seeding of test mock environment completed successfully.");
  process.exit(0);
}

seedTestData();
