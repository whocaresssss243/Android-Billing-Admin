/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./components/AuthProvider";
import { Login } from "./pages/auth/Login";
import { PortalLayout } from "./pages/portal/PortalLayout";
import { Dashboard } from "./pages/portal/Dashboard";
import { Tenants } from "./pages/portal/Tenants";
import { TenantDetail } from "./pages/portal/TenantDetail";
import { Subscriptions } from "./pages/portal/Subscriptions";
import { AuditLogs } from "./pages/portal/AuditLogs";
import { NotFound } from "./pages/portal/NotFound";
import { NotAuthorized } from "./pages/portal/NotAuthorized";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/portal" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/portal" element={<PortalLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="tenants" element={<Tenants />} />
            <Route path="tenants/:uid" element={<TenantDetail />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="audit" element={<AuditLogs />} />
            <Route path="unauthorized" element={<NotAuthorized />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

