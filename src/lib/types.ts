import { ReactNode } from "react";
import { FieldValue } from "firebase-admin/firestore";

export interface AdminUser {
  uid: string;
  email: string;
  role: "superadmin" | "support" | "analyst";
  isActive: boolean;
  createdAt: number;
}

export interface Tenant {
  uid: string;
  phone?: string;
  email?: string;
  category?: string;
  createdAt?: number;
  // joined fields
  subscription?: any;
  adminContext?: any;
  auth?: {
    disabled: boolean;
    lastSignInTime?: string;
    creationTime?: string;
  } | null;
}

export interface TenantProduct {
  id: string;
  name?: string;
  sku?: string;
  category?: string;
  price?: number;
  stock?: number;
  minStock?: number;
  taxRate?: number;
  unit?: string;
  isFavorite?: boolean;
  isDeleted?: boolean;
  metadata?: unknown;
  trackStock?: boolean;
  createdAt?: number;
  lastUpdated?: number;
}

export interface TenantOrder {
  id: string;
  displayId?: string;
  subtotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  totalAmount?: number;
  paymentMethod?: string;
  status?: string;
  customerName?: string;
  customerPhone?: string;
  tableName?: string;
  staffName?: string;
  items?: any[];
  createdAt?: number;
  // added for colGroup
  tenantUid?: string;
}

export interface TenantExpense {
  id: string;
  title?: string;
  amount?: number;
  category?: string;
  note?: string;
  createdAt?: number;
}

export interface AuditLog {
  id?: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetUid: string;
  before: any;
  after: any;
  timestamp?: number | FieldValue;
}

export type Result<T> = { data: T; error?: never } | { data?: never; error: string };
