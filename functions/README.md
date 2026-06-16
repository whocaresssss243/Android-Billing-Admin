# EazePOS Android Cloud Data Sync Remediation Specification

This directory contains the Firebase Cloud Functions backing project **`androidbilling-f801b`** for scheduled analytics rollup and freshness operations telemetry check-ins.

To close the client-to-cloud data gaps completely, the Android mobile application must implement the following architectural and schema updates.

---

## 📋 Separate Prompt Set / Specification for Android Engineers

### Objective
Ensure EazePOS (Kotlin/Android) provides complete, reliable cloud backups on secondary schema items (order items, addons, staff, inventory ledger, etc.) and transitions from a **manual one-tap** backup trigger model to a **background auto-sync** operation.

---

### Task 1: Extend `CloudSyncManager.backupDataToCloud()`
Enhance the backup manager to push all local SQLite table entities that are currently missing from the Firestore tree.

#### Target Firestore Subcollection Key Paths:
1. **Order Items**:
   - **Path**: `users/{uid}/orders/{orderId}/items/{itemId}`
   - **Schema**: Mirrored local `OrderItemEntity`. Map keys inside order detail subcollections.
2. **Customers**:
   - **Path**: `users/{uid}/customers/{customerId}`
   - **Schema**: `{ id, name, phone, email, creditBalance, lastUpdated, isDeleted }`
3. **Staff (Operators)**:
   - **Path**: `users/{uid}/staff/{staffId}`
   - **Schema**: `{ id, name, role, isDeleted, lastUpdated }`
4. **Product Addons**:
   - **Path**: `users/{uid}/addons/{addonId}`
   - **Schema**: `{ id, name, price, lastUpdated, isDeleted }`
5. **Product Variations**:
   - **Path**: `users/{uid}/variations/{variationId}`
   - **Schema**: `{ id, productId, name, priceMarkup, lastUpdated, isDeleted }`
6. **Inventory Ledger**:
   - **Path**: `users/{uid}/inventory_ledger/{ledgerId}`
   - **Schema**: `{ id, productId, quantityChange, type (Restock/Sale/Correction), lastUpdated }`

---

### Task 2: Robust Polymorphic Product Metadata Serialization
The local `product.metadata` polymorphic sealed class can serialize poorly to Firebase. Write custom type-discriminator ser-de converters on both backup and restore:

#### Rule:
- Explicitly map Kotlin sealed metadata properties into a plain nested key-value map before saving.
- Include a strict `type` field containing one of the approved `@SerialName` discriminator values:
  - `"grocery"`
  - `"apparel"`
  - `"electronics"`
  - `"food_and_beverage"`
  - `"services"`
  - `"generic"`
- Do the exact inverse mapping deserializer when restoring from database cache during deep device disaster recovery.

---

### Task 3: Sync Status Indicators on Orders
Avoid redundant operations payload pushes on every network session:
- Set `orders.syncedToCloud = true` upon a successful push sequence response.
- Exclude already-synced orders from subsequent backup iterations.
- Explicitly attach `updatedAt: Long` (epoch milliseconds) and `appVersion: String` to each order record to guarantee freshness trigger captures.

---

### Task 4: Move from Manual One-Tap to Automatic Background `WorkManager`
Implement silent, scheduled uploads:
- Register a periodic `WorkManager` worker executing every **2 to 4 hours** (when device is connected to unmetered Wi-Fi or charging).
- Use a **"Last-Write-Wins"** logic resolver comparing SQLite `lastUpdated` vs Firestore `lastUpdated`.
- Pass current Android binary bundle version `BuildConfig.VERSION_NAME` in the backup payload as `versionName` or `appVersion` across all collections. This triggers the Firebase freshness detection systems to register device fleet metrics.

---

## 🚀 Deployed Cloud Infrastructure Configuration

The triggers in `/functions/src/index.ts` automatically watch the collections mentioned above to compute operational alerts, backup freshness metrics, and aggregate GMV. Keep all entity keys in camelCase to match Firestore requirements.
