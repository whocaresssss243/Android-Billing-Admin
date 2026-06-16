export class MockStore {
  data: Record<string, Record<string, any>> = {};

  constructor() {
    this.initDefaultData();
  }

  initDefaultData() {
    // Populate users
    this.data["users"] = {
      tenant_cafe: {
        phone: "+919876543210",
        email: "cafe@test.com",
        category: "Food & Beverage",
        createdAt: Date.now() - 15 * 24 * 60 * 60 * 1000,
      },
      tenant_grocery: {
        phone: "+919876543211",
        email: "grocery@test.com",
        category: "Grocery",
        createdAt: Date.now() - 45 * 24 * 60 * 60 * 1000,
      },
      tenant_service: {
        phone: "+919876543212",
        email: "salon@test.com",
        category: "Service-Based",
        createdAt: Date.now() - 5 * 24 * 60 * 60 * 1000,
      }
    };

    // Subscriptions
    this.data["subscriptions"] = {
      tenant_cafe: {
        planId: "growth_tier_monthly",
        status: "ACTIVE",
        billingPeriod: "monthly",
        currentPeriodEnd: Date.now() + 15 * 24 * 60 * 60 * 1000,
        features: ["loyalty", "multi_terminal", "inventory"],
        limits: { terminals: 5 },
      },
      tenant_grocery: {
        planId: "starter_tier_monthly",
        status: "ACTIVE",
        billingPeriod: "monthly",
        currentPeriodEnd: Date.now() + 2 * 24 * 60 * 60 * 1000,
        features: ["basic_billing", "reports"],
        limits: { terminals: 1 },
      },
      tenant_service: {
        planId: "starter_tier_monthly",
        status: "INACTIVE",
        billingPeriod: "monthly",
        currentPeriodEnd: Date.now() - 2 * 24 * 60 * 60 * 1000,
        features: ["basic_billing", "reports"],
        limits: { terminals: 1 },
      }
    };

    // Tenant admin context
    this.data["tenant_admin"] = {
      tenant_cafe: {
        notes: "Cafe testing merchant. High operational volumes of espressos.",
        isFlagged: false,
        lastBackupAt: Date.now() - 2 * 24 * 60 * 60 * 1000,
        lastSeenAppVersion: "3.2.1-v6",
      },
      tenant_grocery: {
        notes: "Grocery outlet. Frequent inventory checks.",
        isFlagged: false,
        lastBackupAt: Date.now() - 1 * 24 * 60 * 60 * 1000,
        lastSeenAppVersion: "3.1.2-v4",
      },
      tenant_service: {
        notes: "Service client with delayed renewal.",
        isFlagged: true,
        lastBackupAt: Date.now() - 10 * 24 * 60 * 60 * 1000,
        lastSeenAppVersion: "3.0.0",
      }
    };

    // Plans
    this.data["plans"] = {
      starter_tier_monthly: {
        id: "starter_tier_monthly",
        name: "Starter Monthly",
        priceMonthly: 499.0,
        priceYearly: 4990.0,
        features: ["basic_billing", "reports"],
        limits: { terminals: 1 },
        isActive: true
      },
      growth_tier_monthly: {
        id: "growth_tier_monthly",
        name: "Growth Monthly",
        priceMonthly: 999.0,
        priceYearly: 9990.0,
        features: ["loyalty", "multi_terminal", "inventory"],
        limits: { terminals: 5 },
        isActive: true
      }
    };

    // Alerts
    this.data["alerts"] = {
      alert_1: {
        id: "alert_1",
        type: "delayed_backup",
        title: "Delayed cloud backup detection",
        description: "Tenant salon@test.com last backup was 10 days ago.",
        severity: "warning",
        status: "active",
        timestamp: Date.now() - 3600000,
        tenantId: "tenant_service"
      },
      alert_2: {
        id: "alert_2",
        type: "high_refund_rate",
        title: "High refund pattern detected",
        description: "Tenant cafe@test.com has over 15% cancellations.",
        severity: "critical",
        status: "resolved",
        timestamp: Date.now() - 7200000,
        tenantId: "tenant_cafe"
      }
    };

    // Audit logs
    this.data["audit_logs"] = {
      log_1: {
        timestamp: Date.now() - 1800000,
        action: "login",
        actorEmail: "operator-bypass@eazepos.com",
        actorRole: "superadmin",
        details: "Logged into internal EazePOS Admin console."
      }
    };

    // Subcollections for Cafe
    this.data["users/tenant_cafe/products"] = {
      prod_coffee: { id: "prod_coffee", name: "Cappuccino Espresso", price: 180.0, trackStock: true, minStock: 25 },
      prod_cookie: { id: "prod_cookie", name: "Chocolate Chip Cookie", price: 90.0, trackStock: true, minStock: 10 },
      prod_cake: { id: "prod_cake", name: "Strawberry Shortcake Slice", price: 220.0, trackStock: false }
    };
    this.data["users/tenant_cafe/orders"] = {
      order_c1: { id: "order_c1", totalAmount: 400.0, taxAmount: 36.0, paymentMethod: "UPI", createdAt: Date.now() - 3 * 3600000, isCompleted: true, status: "COMPLETED" },
      order_c2: { id: "order_c2", totalAmount: 220.0, taxAmount: 19.8, paymentMethod: "Cash", createdAt: Date.now() - 1 * 3600000, isCompleted: true, status: "COMPLETED" },
      order_c3: { id: "order_c3", totalAmount: 180.0, taxAmount: 16.2, paymentMethod: "Card", createdAt: Date.now() - 25 * 3600000, isCompleted: true, status: "COMPLETED" }
    };
    this.data["users/tenant_cafe/expenses"] = {
      exp_c1: { id: "exp_c1", amount: 500.0, category: "Produce / Ingredients", createdAt: Date.now() - 12 * 24 * 3600000 },
      exp_c2: { id: "exp_c2", amount: 1200.0, category: "Electricity", createdAt: Date.now() - 8 * 24 * 3600000 }
    };

    // Subcollections for Grocery
    this.data["users/tenant_grocery/products"] = {
      prod_milk: { id: "prod_milk", name: "Organic Whole Milk 1L", price: 65.0, trackStock: true, minStock: 40 },
      prod_bread: { id: "prod_bread", name: "Whole Wheat Bread", price: 45.0, trackStock: true, minStock: 20 },
      prod_eggs: { id: "prod_eggs", name: "Free Range Eggs 12pk", price: 120.0, trackStock: true, minStock: 15 }
    };
    this.data["users/tenant_grocery/orders"] = {
      order_g1: { id: "order_g1", totalAmount: 230.0, taxAmount: 11.5, paymentMethod: "Cash", createdAt: Date.now() - 12 * 3600000, isCompleted: true, status: "COMPLETED" },
      order_g2: { id: "order_g2", totalAmount: 450.0, taxAmount: 22.5, paymentMethod: "UPI", createdAt: Date.now() - 5 * 3600000, isCompleted: true, status: "COMPLETED" }
    };
    this.data["users/tenant_grocery/expenses"] = {
      exp_g1: { id: "exp_g1", amount: 2000.0, category: "Supplier stock buy", createdAt: Date.now() - 15 * 24 * 3600000 }
    };

    // Subcollections for Service
    this.data["users/tenant_service/products"] = {
      prod_haircut: { id: "prod_haircut", name: "Standard Mens Haircut", price: 350.0, trackStock: false },
      prod_shave: { id: "prod_shave", name: "Classic Beard Shave", price: 150.0, trackStock: false }
    };
    this.data["users/tenant_service/orders"] = {
      order_s1: { id: "order_s1", totalAmount: 500.0, taxAmount: 45.0, paymentMethod: "UPI", createdAt: Date.now() - 2 * 24 * 3600000, isCompleted: true, status: "COMPLETED" }
    };
    this.data["users/tenant_service/expenses"] = {
      exp_s1: { id: "exp_s1", amount: 150.0, category: "Sani wipes", createdAt: Date.now() - 3 * 24 * 3600000 }
    };
  }

  getDoc(parentPath: string, id: string) {
    const col = this.data[parentPath];
    return col ? col[id] : undefined;
  }

  setDoc(parentPath: string, id: string, data: any, options?: any) {
    if (!this.data[parentPath]) {
      this.data[parentPath] = {};
    }
    if (options?.merge) {
      this.data[parentPath][id] = { ...this.data[parentPath][id], ...data };
    } else {
      this.data[parentPath][id] = data;
    }
  }

  updateDoc(parentPath: string, id: string, data: any) {
    if (this.data[parentPath] && this.data[parentPath][id]) {
      this.data[parentPath][id] = { ...this.data[parentPath][id], ...data };
    }
  }

  deleteDoc(parentPath: string, id: string) {
    if (this.data[parentPath]) {
      delete this.data[parentPath][id];
    }
  }
}

export class MockDocumentReference {
  constructor(public id: string, public parentPath: string, public store: MockStore) {}
  
  get parent() {
    const parts = this.parentPath.split("/");
    const isSubcollection = parts.length > 2;
    const parentId = isSubcollection ? parts[parts.length - 2] : null;
    return {
      parent: parentId ? { id: parentId } : null
    };
  }

  async get() {
    const data = this.store.getDoc(this.parentPath, this.id);
    return new MockDocumentSnapshot(this.id, data, data !== undefined, this);
  }

  async set(data: any, options?: any) {
    this.store.setDoc(this.parentPath, this.id, data, options);
    return { writeTime: Date.now() };
  }

  async update(data: any) {
    this.store.updateDoc(this.parentPath, this.id, data);
    return { writeTime: Date.now() };
  }

  async delete() {
    this.store.deleteDoc(this.parentPath, this.id);
    return { writeTime: Date.now() };
  }
}

export class MockQuery {
  filters: Array<(docs: any[]) => any[]> = [];

  constructor(public parentPath: string, public store: MockStore, public isCollectionGroup: boolean = false) {}

  where(fieldPath: string, opStr: string, value: any) {
    const q = new MockQuery(this.parentPath, this.store, this.isCollectionGroup);
    q.filters = [...this.filters, (docs) => {
      return docs.filter(doc => {
        const item = doc.data();
        if (!item) return false;
        const val = item[fieldPath];
        if (opStr === "==") return val === value;
        if (opStr === ">=") return val >= value;
        if (opStr === "<=") return val <= value;
        return true;
      });
    }];
    return q;
  }

  orderBy(fieldPath: string, direction: "asc" | "desc" = "asc") {
    const q = new MockQuery(this.parentPath, this.store, this.isCollectionGroup);
    q.filters = [...this.filters, (docs) => {
      const sorted = [...docs];
      sorted.sort((a, b) => {
        const valA = a.data()?.[fieldPath];
        const valB = b.data()?.[fieldPath];
        
        if (valA === undefined && valB === undefined) return 0;
        if (valA === undefined) return direction === "asc" ? -1 : 1;
        if (valB === undefined) return direction === "asc" ? 1 : -1;
        
        if (valA < valB) return direction === "asc" ? -1 : 1;
        if (valA > valB) return direction === "asc" ? 1 : -1;
        return 0;
      });
      return sorted;
    }];
    return q;
  }

  limit(num: number) {
    const q = new MockQuery(this.parentPath, this.store, this.isCollectionGroup);
    q.filters = [...this.filters, (docs) => docs.slice(0, num)];
    return q;
  }

  startAfter(...args: any[]) {
    return this;
  }

  async get() {
    let rawDocs: any[] = [];
    if (this.isCollectionGroup) {
      const suffix = "/" + this.parentPath;
      for (const [pathKey, colData] of Object.entries(this.store.data)) {
        if (pathKey === this.parentPath || pathKey.endsWith(suffix)) {
          for (const [docId, docVal] of Object.entries(colData)) {
            rawDocs.push({ id: docId, parentPath: pathKey, data: docVal });
          }
        }
      }
    } else {
      const colData = this.store.data[this.parentPath] || {};
      for (const [docId, docVal] of Object.entries(colData)) {
        rawDocs.push({ id: docId, parentPath: this.parentPath, data: docVal });
      }
    }

    let mappedDocs = rawDocs.map(item => {
      const ref = new MockDocumentReference(item.id, item.parentPath, this.store);
      return new MockQueryDocumentSnapshot(item.id, item.data, ref);
    });

    for (const filter of this.filters) {
      mappedDocs = filter(mappedDocs);
    }

    return new MockQuerySnapshot(mappedDocs);
  }
}

export class MockCollectionReference extends MockQuery {
  constructor(parentPath: string, store: MockStore) {
    super(parentPath, store, false);
  }

  doc(id?: string) {
    const finalId = id || "doc_" + Math.random().toString(36).substring(2, 10);
    return new MockDocumentReference(finalId, this.parentPath, this.store);
  }

  async add(data: any) {
    const id = "doc_" + Math.random().toString(36).substring(2, 10);
    this.store.setDoc(this.parentPath, id, data);
    return new MockDocumentReference(id, this.parentPath, this.store);
  }
}

export class MockQuerySnapshot {
  constructor(public docs: MockQueryDocumentSnapshot[]) {}
  get size() {
    return this.docs.length;
  }
  get empty() {
    return this.docs.length === 0;
  }
}

export class MockQueryDocumentSnapshot {
  constructor(public id: string, public _data: any, public ref: MockDocumentReference) {}
  get exists() {
    return true;
  }
  data() {
    return this._data;
  }
}

export class MockDocumentSnapshot {
  constructor(public id: string, public _data: any, public exists: boolean, public ref: MockDocumentReference) {}
  data() {
    return this._data;
  }
}

export class MockFirestore {
  store = new MockStore();

  collection(path: string) {
    return new MockCollectionReference(path, this.store);
  }

  collectionGroup(name: string) {
    return new MockQuery(name, this.store, true);
  }
}
