import { Router } from "express";
import { requireAdminMiddleware, createRateLimiter, requireRole } from "../lib/auth/requireAdmin";
import {
  listTenants,
  getTenant,
  listTenantProducts,
  listTenantOrders,
  listAllOrders,
  listTenantExpenses,
  withAudit,
  getTenantAdmin,
  setTenantAdmin,
  listAllPlans,
  createPlan,
  updatePlan,
  updateSubscriptionAndEntitlements,
  getSubscription
} from "../lib/firestore";
import { getFleetAnalytics } from "../lib/firestore/analytics";
import { adminAuth, adminDb } from "../lib/firebase/admin";
import { toCSV } from "../lib/csv";
import { z } from "zod";

const router = Router();

// Rate limiters for sensitive endpoints to prevent brute force or abuse
const passwordResetRateLimiter = createRateLimiter(5, 15 * 60 * 1000); // 5 request limit per 15 mins block
const statusChangeRateLimiter = createRateLimiter(10, 15 * 60 * 1000); // 10 request limit per 15 mins block

// all routes require admin
router.use(requireAdminMiddleware);

// --- Queries ---

router.get("/analytics", async (req, res) => {
  const { from, to } = req.query;
  const result = await getFleetAnalytics(
    from ? parseInt(from as string, 10) : undefined,
    to ? parseInt(to as string, 10) : undefined
  );
  if (result.error) {
    res.status(500).json(result);
    return;
  }
  res.json(result);
});

router.get("/tenants", async (req, res) => {
  const { search, category, limit } = req.query;
  const result = await listTenants({
    search: search as string,
    category: category as string,
    limit: limit ? parseInt(limit as string, 10) : 20,
  });
  if (result.error) {
    res.status(500).json(result);
    return;
  }
  res.json(result);
});

router.get("/tenants/:uid", async (req, res) => {
  const { uid } = req.params;
  const result = await getTenant(uid);
  if (result.error) {
    res.status(404).json(result);
    return;
  }
  
  // also fetch auth info safely
  try {
    const userRecord = await adminAuth.getUser(uid);
    result.data.auth = {
      disabled: userRecord.disabled,
      lastSignInTime: userRecord.metadata.lastSignInTime,
      creationTime: userRecord.metadata.creationTime,
    };
  } catch (e) {
    result.data.auth = null;
  }

  res.json(result);
});

router.get("/tenants/:uid/products", async (req, res) => {
  const { uid } = req.params;
  const result = await listTenantProducts(uid);
  res.json(result);
});

router.get("/orders/all", async (req, res) => {
  const { status, limit } = req.query;
  const result = await listAllOrders({
    status: status as string,
    limit: limit ? parseInt(limit as string, 10) : 50,
  });
  res.json(result);
});

router.get("/tenants/:uid/orders", async (req, res) => {
  const { uid } = req.params;
  const { status, limit } = req.query;
  const result = await listTenantOrders(uid, {
    status: status as string,
    limit: limit ? parseInt(limit as string, 10) : 50,
  });
  res.json(result);
});

router.get("/tenants/:uid/expenses", async (req, res) => {
  const { uid } = req.params;
  const { limit } = req.query;
  const result = await listTenantExpenses(uid, undefined, limit ? parseInt(limit as string, 10) : 50);
  res.json(result);
});

// --- Support Actions ---

// Password reset
router.post("/support/reset-password", passwordResetRateLimiter, async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
      email: z.string().email("Invalid email address"),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid, email } = parsed.data;
    const actor = req.adminSession!;
    
    // Check support role (support, superadmin allowed). Using the token claim.
    if (actor.role !== "superadmin" && actor.role !== "support") {
      res.status(403).json({ error: "Insufficient permissions" }); return;
    }

    const resetLink = await withAudit(
      actor,
      "reset_password",
      "tenant",
      uid,
      null,
      null,
      async () => {
        return await adminAuth.generatePasswordResetLink(email);
      }
    );

    res.json({ data: { message: "Password reset link generated", link: resetLink } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/toggle-auth", statusChangeRateLimiter, async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
      disable: z.boolean(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid, disable } = parsed.data;
    const actor = req.adminSession!;
    if (actor.role !== "superadmin" && actor.role !== "support") {
      res.status(403).json({ error: "Insufficient permissions" }); return;
    }

    await withAudit(
      actor,
      disable ? "disable_tenant" : "enable_tenant",
      "tenant",
      uid,
      { disabled: !disable },
      { disabled: disable },
      async () => {
        await adminAuth.updateUser(uid, { disabled: disable });
        if (disable) {
          await adminAuth.revokeRefreshTokens(uid);
        }
      }
    );

    res.json({ data: { message: `Account ${disable ? 'disabled' : 'enabled'} successfully` } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/edit-category", async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
      category: z.string().min(1, "Category is required"),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid, category } = parsed.data;
    const actor = req.adminSession!;
    if (actor.role !== "superadmin" && actor.role !== "support") {
      res.status(403).json({ error: "Insufficient permissions" }); return;
    }

    const prevResult = await getTenant(uid);
    if (prevResult.error) { res.status(404).json(prevResult); return; }

    await withAudit(
      actor,
      "edit_category",
      "tenant",
      uid,
      { category: prevResult.data.category },
      { category },
      async () => {
        await adminDb.collection("users").doc(uid).update({ "category": category });
      }
    );

    res.json({ data: { message: "Category updated" } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/edit-notes", async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
      notes: z.string().optional().default(""),
      isFlagged: z.boolean().optional().default(false),
      tags: z.array(z.string()).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid, notes, isFlagged, tags } = parsed.data;
    const actor = req.adminSession!;
    if (actor.role !== "superadmin" && actor.role !== "support") {
      res.status(403).json({ error: "Insufficient permissions" }); return;
    }

    const prevResult = await getTenantAdmin(uid);
    const before = prevResult.data || {};
    
    const after = { ...before, notes, isFlagged };
    if (tags !== undefined) {
      after.tags = tags;
    }

    await withAudit(
      actor,
      "edit_notes",
      "tenant_admin",
      uid,
      before,
      after,
      async () => {
        await setTenantAdmin(uid, after);
      }
    );

    res.json({ data: { message: "Notes upated" } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/edit-profile", async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
      phone: z.string().optional(),
      email: z.string().email().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid, phone, email } = parsed.data;
    const actor = req.adminSession!;
    if (actor.role !== "superadmin" && actor.role !== "support") {
      res.status(403).json({ error: "Insufficient permissions" }); return;
    }

    const prevResult = await getTenant(uid);
    if (prevResult.error) { res.status(404).json(prevResult); return; }

    const before = { phone: prevResult.data.phone, email: prevResult.data.email };
    const after = { 
      phone: phone !== undefined ? phone : prevResult.data.phone, 
      email: email !== undefined ? email : prevResult.data.email 
    };

    await withAudit(
      actor,
      "edit_profile",
      "tenant",
      uid,
      before,
      after,
      async () => {
        const updates: any = {};
        if (phone !== undefined) updates.phone = phone;
        if (email !== undefined) updates.email = email;
        await adminDb.collection("users").doc(uid).update(updates);
      }
    );

    res.json({ data: { message: "Profile updated successfully" } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/delete-tenant", async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid } = parsed.data;
    const actor = req.adminSession!;
    if (actor.role !== "superadmin") {
      res.status(403).json({ error: "Superadmin status required to initiate deletion" }); return;
    }

    await withAudit(
      actor,
      "delete_tenant",
      "tenant",
      uid,
      { isDeleted: false },
      { isDeleted: true },
      async () => {
        await adminAuth.updateUser(uid, { disabled: true });
        await adminAuth.revokeRefreshTokens(uid);
        await adminDb.collection("users").doc(uid).update({ isDeleted: true });
        // other tombstone logic could go here
      }
    );

    res.json({ data: { message: "Tenant tombstoned and disabled" } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/audit-view", async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid } = parsed.data;
    const actor = req.adminSession!;

    await withAudit(
      actor,
      "view_as_tenant",
      "tenant",
      uid,
      null,
      null,
      async () => {
        // Just acknowledging the view for audit purposes
      }
    );

    // Fetch all raw data simulating "view as tenant"
    const t = await getTenant(uid);
    const p = await listTenantProducts(uid);
    const o = await listTenantOrders(uid, { limit: 10 });
    const e = await listTenantExpenses(uid, undefined, 10);

    res.json({ data: { tenant: t.data, products: p.data, orders: o.data?.orders, expenses: e.data?.expenses } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/support/export-tenant", async (req, res) => {
  try {
    const schema = z.object({
      uid: z.string().min(1, "UID is required"),
      format: z.string().optional().default("json"),
      type: z.string().optional().default("full"),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input structure", details: parsed.error.format() });
      return;
    }

    const { uid, format, type } = parsed.data;
    const actor = req.adminSession!;

    await withAudit(
      actor,
      "export",
      "tenant",
      uid,
      null,
      { format, type },
      async () => {}
    );

    const t = await getTenant(uid);
    const p = await listTenantProducts(uid);
    const o = await listTenantOrders(uid, { limit: 1000 });
    const e = await listTenantExpenses(uid, undefined, 1000);

    const exportData: any = {
      tenant: t.data,
      products: p.data,
      orders: o.data?.orders,
      expenses: e.data?.expenses
    };

    if (format === "csv") {
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="export-${uid}-${type}.csv"`);
      
      if (type === "products") return res.send(toCSV(exportData.products || []));
      if (type === "orders") return res.send(toCSV(exportData.orders || []));
      if (type === "expenses") return res.send(toCSV(exportData.expenses || []));
      return res.status(400).json({error: "CSV format requires specific type (products, orders, expenses)"});
    }

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="export-${uid}-full.json"`);
    res.send(exportData);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/plans", async (req, res) => {
  try {
    const plansResult = await listAllPlans();
    if (plansResult.error) {
      res.status(500).json({ error: plansResult.error });
      return;
    }
    res.json({ data: plansResult.data });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/plans", async (req, res) => {
  try {
    const actor = req.adminSession!;
    if (actor.role !== "superadmin") {
      res.status(403).json({ error: "Only superadmins can manage plans" });
      return;
    }

    const planSchema = z.object({
      name: z.string(),
      priceMonthly: z.number(),
      currency: z.string().default("INR"),
      features: z.object({
        maxProducts: z.number().default(100),
        cloudBackup: z.boolean().default(false),
        voiceAI: z.boolean().default(false),
        appointments: z.boolean().default(false),
      }),
      isActive: z.boolean().default(true),
    });

    const parsed = planSchema.parse(req.body);

    await withAudit(
      actor,
      "create_plan",
      "plan",
      "new",
      null,
      parsed,
      async () => {
        const result = await createPlan(parsed);
        if (result.error) throw new Error(result.error);
        res.json({ data: { message: "Plan created successfully", id: result.data } });
      }
    );
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

router.put("/plans/:id", async (req, res) => {
  try {
    const actor = req.adminSession!;
    if (actor.role !== "superadmin") {
      res.status(403).json({ error: "Only superadmins can manage plans" });
      return;
    }

    const { id } = req.params;

    const planSchema = z.object({
      name: z.string().optional(),
      priceMonthly: z.number().optional(),
      currency: z.string().optional(),
      features: z.object({
        maxProducts: z.number().optional(),
        cloudBackup: z.boolean().optional(),
        voiceAI: z.boolean().optional(),
        appointments: z.boolean().optional(),
      }).optional(),
      isActive: z.boolean().optional(),
    });

    const parsed = planSchema.parse(req.body);

    const planDoc = await adminDb.collection("plans").doc(id).get();
    if (!planDoc.exists) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }
    const before = planDoc.data();

    await withAudit(
      actor,
      "update_plan",
      "plan",
      id,
      before,
      parsed,
      async () => {
        const result = await updatePlan(id, parsed);
        if (result.error) throw new Error(result.error);
        res.json({ data: { message: "Plan updated successfully" } });
      }
    );
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

router.get("/billing/dashboard", async (req, res) => {
  try {
    const actor = req.adminSession!;
    const isAnalyst = actor.role === "analyst";

    const plansResult = await adminDb.collection("plans").get();
    const plans = plansResult.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));

    const tenantsResult = await adminDb.collection("users").get();
    const tenantsRaw = tenantsResult.docs.map(doc => ({ uid: doc.id, ...doc.data() } as any));

    const subResult = await adminDb.collection("subscriptions").get();
    const subscriptions: Record<string, any> = {};
    subResult.docs.forEach(doc => {
      subscriptions[doc.id] = doc.data();
    });

    const billingTenants = tenantsRaw.map(t => {
      const sub = subscriptions[t.uid] || { planId: "free", status: "trialing" };
      const plan = plans.find(p => p.id === sub.planId) || { name: "Free / Trial", priceMonthly: 0, currency: "INR" };

      return {
        uid: t.uid,
        email: isAnalyst ? (t.email ? t.email.replace(/(?<=.{2}).(?=[^@]*?.{2}@)/g, "*") : "") : (t.email || ""),
        phone: isAnalyst ? (t.phone ? t.phone.replace(/.(?=.{4})/g, "*") : "") : (t.phone || ""),
        category: t.category,
        createdAt: t.createdAt,
        subscription: {
          planId: sub.planId,
          planName: plan.name,
          priceMonthly: plan.priceMonthly || 0,
          currency: plan.currency || "INR",
          status: sub.status || "trialing",
          trialEndsAt: sub.trialEndsAt || null,
          currentPeriodEnd: sub.currentPeriodEnd || null,
        }
      };
    });

    let mrr = 0;
    let trialsEnding7Days = 0;
    let pastDueCount = 0;
    let churnCount = 0;

    const nowMs = Date.now();
    const sevenDaysFromNowMs = nowMs + 7 * 24 * 60 * 60 * 1000;

    Object.entries(subscriptions).forEach(([uid, sub]) => {
      const plan = plans.find(p => p.id === sub.planId);
      const isPaying = sub.status === "active";
      if (isPaying && plan) {
        mrr += (plan.priceMonthly || 0);
      }
      
      if (sub.status === "trialing" && sub.trialEndsAt) {
        if (sub.trialEndsAt >= nowMs && sub.trialEndsAt <= sevenDaysFromNowMs) {
          trialsEnding7Days++;
        }
      }

      if (sub.status === "past_due") {
        pastDueCount++;
      }

      if (sub.status === "canceled") {
        churnCount++;
      }
    });

    res.json({
      data: {
        kpis: {
          mrr,
          trialsEnding7Days,
          pastDueCount,
          churnCount
        },
        tenants: billingTenants,
        plans
      }
    });

  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/subscriptions/:uid", async (req, res) => {
  try {
    const actor = req.adminSession!;
    if (actor.role !== "superadmin") {
      res.status(403).json({ error: "Only superadmins can modify tenant subscriptions" });
      return;
    }

    const { uid } = req.params;

    const subUpdateSchema = z.object({
      planId: z.string(),
      status: z.string(),
      trialEndsAt: z.number().nullable().optional(),
      currentPeriodEnd: z.number().nullable().optional(),
    });

    const parsed = subUpdateSchema.parse(req.body);

    const existingSubDoc = await adminDb.collection("subscriptions").doc(uid).get();
    const before = existingSubDoc.exists ? existingSubDoc.data() : null;

    await withAudit(
      actor,
      "update_subscription",
      "tenant",
      uid,
      before,
      parsed,
      async () => {
        const result = await updateSubscriptionAndEntitlements(uid, parsed);
        if (result.error) throw new Error(result.error);
        res.json({ data: { message: "Subscription updated successfully" } });
      }
    );
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// GET /api/admin/audit: Searchable, filterable, paginated audit reader
router.get("/audit", async (req, res) => {
  try {
    const actor = req.adminSession!;
    const isAnalyst = actor.role === "analyst";

    const { 
      actorEmail, 
      action, 
      targetUid, 
      startDate, 
      endDate,
      limit = "50",
      page = "1"
    } = req.query;

    const parsedLimit = parseInt(limit as string, 10);
    const parsedPage = parseInt(page as string, 10);

    // Get raw collection
    const snapshot = await adminDb.collection("audit_logs").orderBy("timestamp", "desc").limit(1000).get();
    
    let logs = snapshot.docs.map(doc => {
      const d = doc.data();
      return {
        id: doc.id,
        actorUid: d.actorUid || "",
        actorEmail: d.actorEmail || "",
        action: d.action || "",
        targetType: d.targetType || "",
        targetUid: d.targetUid || "",
        before: d.before || null,
        after: d.after || null,
        timestamp: d.timestamp?.toMillis ? d.timestamp.toMillis() : (typeof d.timestamp === "number" ? d.timestamp : Date.now()),
      };
    });

    // Mask PII if active viewer is an analyst
    if (isAnalyst) {
      logs = logs.map(l => ({
        ...l,
        actorEmail: l.actorEmail ? l.actorEmail.replace(/(?<=.{2}).(?=[^@]*?.{2}@)/g, "*") : "analyst",
        before: "[REDACTED - ANALYST ROLE]",
        after: "[REDACTED - ANALYST ROLE]"
      }));
    }

    // Apply filters in node memory for safety/no multi-index crash
    if (actorEmail) {
      const emailTerm = (actorEmail as string).toLowerCase();
      logs = logs.filter(l => l.actorEmail.toLowerCase().includes(emailTerm) || l.actorUid.toLowerCase() === emailTerm);
    }
    if (action) {
      const actionTerm = (action as string).toLowerCase();
      logs = logs.filter(l => l.action.toLowerCase().includes(actionTerm));
    }
    if (targetUid) {
      const tarTerm = (targetUid as string).toLowerCase();
      logs = logs.filter(l => l.targetUid.toLowerCase().includes(tarTerm));
    }
    if (startDate) {
      const startMs = new Date(startDate as string).getTime();
      logs = logs.filter(l => l.timestamp >= startMs);
    }
    if (endDate) {
      const endMs = new Date(endDate as string).getTime() + 24 * 60 * 60 * 1000;
      logs = logs.filter(l => l.timestamp <= endMs);
    }

    const totalCount = logs.length;
    const startIndex = (parsedPage - 1) * parsedLimit;
    const paginatedLogs = logs.slice(startIndex, startIndex + parsedLimit);

    res.json({
      data: {
        logs: paginatedLogs,
        pagination: {
          total: totalCount,
          page: parsedPage,
          limit: parsedLimit,
          totalPages: Math.ceil(totalCount / parsedLimit)
        }
      }
    });

  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/admin/audit/export: Export log of audits for Superadmins
router.get("/audit/export", async (req, res) => {
  try {
    const actor = req.adminSession!;
    if (actor.role !== "superadmin") {
      res.status(403).json({ error: "Action forbidden: Only superadmins can export full audit logs" });
      return;
    }

    await withAudit(
      actor,
      "export_audit_log",
      "system",
      "audit_logs",
      null,
      null,
      async () => {}
    );

    const snapshot = await adminDb.collection("audit_logs").orderBy("timestamp", "desc").limit(5000).get();
    const logs = snapshot.docs.map(doc => {
      const d = doc.data();
      return {
        id: doc.id,
        ...d,
        timestamp: d.timestamp?.toMillis ? d.timestamp.toMillis() : d.timestamp,
      };
    });

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", "attachment; filename=eazepos-audit-export.json");
    res.send(JSON.stringify(logs, null, 2));

  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/admin/health: Aggregate device fleet version histogram and backup freshness alerts
router.get("/health", async (req, res) => {
  try {
    // 1. Fetch tenants context
    const tenantsRef = await adminDb.collection("users").get();
    const tenants = tenantsRef.docs.map(doc => ({ uid: doc.id, ...doc.data() } as any));

    // 2. Fetch tenant_admin metadata entries
    const adminRef = await adminDb.collection("tenant_admin").get();
    const adminMetadata: Record<string, any> = {};
    adminRef.docs.forEach(doc => {
      adminMetadata[doc.id] = doc.data();
    });

    const nowMs = Date.now();
    const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;

    let staleBackupCount = 0;
    let freshBackupCount = 0;
    let neverBackedUpCount = 0;
    const versionSpread: Record<string, number> = {};
    const backupIssues: any[] = [];

    tenants.forEach(t => {
      const meta = adminMetadata[t.uid] || {};
      const lastBackup = meta.lastBackupAt || null;
      const appVersion = meta.lastSeenAppVersion || "Unknown";

      // Increment version histogram
      versionSpread[appVersion] = (versionSpread[appVersion] || 0) + 1;

      if (!lastBackup) {
        neverBackedUpCount++;
        backupIssues.push({
          uid: t.uid,
          name: t.email || t.phone || t.uid,
          status: "NEVER_BACKED_UP",
          lastBackupAt: null,
          appVersion,
        });
      } else if (lastBackup < sevenDaysAgoMs) {
        staleBackupCount++;
        backupIssues.push({
          uid: t.uid,
          name: t.email || t.phone || t.uid,
          status: "STALE",
          lastBackupAt: lastBackup,
          appVersion,
        });
      } else {
        freshBackupCount++;
      }
    });

    const versionData = Object.entries(versionSpread).map(([version, count]) => ({
      version,
      count
    }));

    res.json({
      data: {
        summary: {
          totalDevicesCount: tenants.length,
          staleBackupCount,
          freshBackupCount,
          neverBackedUpCount,
        },
        versionHistogram: versionData,
        staleTenants: backupIssues
      }
    });

  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/admin/health/diagnose: Run alert generator rules to flags clients
router.post("/health/diagnose", async (req, res) => {
  try {
    const actor = req.adminSession!;
    if (actor.role === "analyst") {
      res.status(403).json({ error: "Analysts are forbidden from running diagnostics scans" });
      return;
    }

    // Query elements
    const tenantsRef = await adminDb.collection("users").get();
    const tenants = tenantsRef.docs.map(doc => ({ uid: doc.id, ...doc.data() } as any));

    const adminRef = await adminDb.collection("tenant_admin").get();
    const adminMetadata: Record<string, any> = {};
    adminRef.docs.forEach(doc => {
      adminMetadata[doc.id] = doc.data();
    });

    const nowMs = Date.now();
    const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
    let alertsCreated = 0;

    for (const t of tenants) {
      const meta = adminMetadata[t.uid] || {};
      const lastBackup = meta.lastBackupAt || null;

      // Rule A: Check for Stale Backup
      if (!lastBackup || lastBackup < sevenDaysAgoMs) {
        const type = "STALE_BACKUP";
        const alertId = `${t.uid}_${type}`;
        
        // Check if alert already exists
        const alertDoc = await adminDb.collection("alerts").doc(alertId).get();
        if (!alertDoc.exists) {
          await adminDb.collection("alerts").doc(alertId).set({
            tenantUid: t.uid,
            tenantEmail: t.email || t.phone || t.uid,
            type,
            severity: !lastBackup ? "CRITICAL" : "WARNING",
            message: !lastBackup 
              ? `Tenant has never backed up local point-of-sale data to the production clouds.`
              : `Tenant cloud backup is stale. Last Backup: ${new Date(lastBackup).toDateString()}`,
            timestamp: Date.now(),
            status: "active"
          });
          alertsCreated++;
        }
      }

      // Rule B: Diagnostics mock sudden business inactivity
      // If tenant joined > 14 days ago but has processed absolutely 0 orders
      const orderDocs = await adminDb.collection(`users/${t.uid}/orders`).limit(1).get();
      if (orderDocs.empty && t.createdAt && (nowMs - t.createdAt) > 14 * 24 * 60 * 60 * 1000) {
        const type = "INACTIVE_TENANT";
        const alertId = `${t.uid}_${type}`;
        const alertDoc = await adminDb.collection("alerts").doc(alertId).get();
        if (!alertDoc.exists) {
          await adminDb.collection("alerts").doc(alertId).set({
            tenantUid: t.uid,
            tenantEmail: t.email || t.phone || t.uid,
            type,
            severity: "MEDIUM",
            message: "This merchant registered 14+ days ago and has processed 0 billing checkouts.",
            timestamp: Date.now(),
            status: "active"
          });
          alertsCreated++;
        }
      }
    }

    res.json({ data: { message: `Diagnostics completed successfully. Spawned ${alertsCreated} alerts.` } });

  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/admin/alerts: Fetch operational attention items
router.get("/alerts", async (req, res) => {
  try {
    const alertsRef = await adminDb.collection("alerts").where("status", "==", "active").orderBy("timestamp", "desc").get();
    const alerts = alertsRef.docs.map(doc => {
      const d = doc.data();
      return {
        id: doc.id,
        ...d,
        timestamp: d.timestamp?.toMillis ? d.timestamp.toMillis() : Date.now(),
      };
    });
    res.json({ data: alerts });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/admin/alerts/:id/resolve: Clear / Resolve caution flags
router.post("/alerts/:id/resolve", async (req, res) => {
  try {
    const actor = req.adminSession!;
    if (actor.role === "analyst") {
      res.status(403).json({ error: "Analysts are unauthorized to dismiss audit alerts" });
      return;
    }

    const { id } = req.params;

    await withAudit(
      actor,
      "resolve_alert",
      "system",
      id,
      null,
      null,
      async () => {
        await adminDb.collection("alerts").doc(id).set({ status: "resolved", resolvedBy: actor.email }, { merge: true });
      }
    );

    res.json({ data: { message: "Alert resolved and cleared." } });

  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
