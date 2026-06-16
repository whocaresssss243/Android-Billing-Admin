import "server-only";
import { adminDb } from "../firebase/admin";
import { Result, TenantProduct } from "../types";

export async function listTenantProducts(uid: string): Promise<Result<TenantProduct[]>> {
  try {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("products")
      .where("isDeleted", "==", false)
      .get();
      
    const products = snapshot.docs.map(doc => {
      const data = doc.data();
      
      // Safely parse product metadata by its "type" field
      let parsedMetadata: any = { type: "generic" };
      if (data.metadata) {
        if (typeof data.metadata === "string") {
          try {
            parsedMetadata = JSON.parse(data.metadata);
          } catch {
            parsedMetadata = { type: "legacy", raw: data.metadata };
          }
        } else if (typeof data.metadata === "object") {
          parsedMetadata = { ...data.metadata };
        } else {
          parsedMetadata = { type: "legacy", value: data.metadata };
        }
      }
      if (parsedMetadata && typeof parsedMetadata === "object" && !parsedMetadata.type) {
        if (parsedMetadata.size || parsedMetadata.color) {
          parsedMetadata.type = "clothing";
        } else if (parsedMetadata.ingredients || parsedMetadata.calories) {
          parsedMetadata.type = "food_and_beverage";
        } else {
          parsedMetadata.type = "generic";
        }
      }

      return {
        id: doc.id,
        name: data.name,
        sku: data.sku,
        category: data.category,
        price: data.price,
        stock: data.stock,
        minStock: data.minStock,
        taxRate: data.taxRate,
        unit: data.unit,
        isFavorite: data.isFavorite,
        isDeleted: data.isDeleted,
        metadata: parsedMetadata,
        trackStock: data.trackStock,
        createdAt: data.createdAt,
        lastUpdated: data.lastUpdated,
      } as TenantProduct;
    });

    return { data: products };
  } catch (error: any) {
    console.error("listTenantProducts error:", error);
    return { error: "Failed to list products" };
  }
}

export async function countActive(uid: string): Promise<Result<number>> {
  try {
    // using aggregate count query to reduce billing/read ops
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection("products")
      .where("isDeleted", "==", false)
      .count()
      .get();
      
    return { data: snapshot.data().count };
  } catch (error: any) {
    console.error("countActive products error:", error);
    return { error: "Failed to count active products" };
  }
}
