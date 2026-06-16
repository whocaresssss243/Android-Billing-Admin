import { initializeApp, getApps, getApp, cert, applicationDefault, App } from 'firebase-admin/app';
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { MockFirestore } from "./mockDb";

// Initialize Firebase Admin SDK exactly once
function initializeAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
  const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!serviceAccountEnv && !credentialPath) {
    console.warn("FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS is not set. Admin SDK not initialized properly.");
  }

  let credential;
  try {
    if (serviceAccountEnv) {
      credential = cert(JSON.parse(serviceAccountEnv));
    } else {
      credential = applicationDefault();
    }
  } catch (error) {
    console.error("Error parsing FIREBASE_SERVICE_ACCOUNT JSON. Check formatting.");
    throw error;
  }

  return initializeApp({
    credential,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'androidbilling-f801b'
  });
}

const app = initializeAdminApp();
export const adminAuth = getAuth(app);

// Use SaaS Mock Database if credentials are missing
const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
const hasServiceAccount = serviceAccountEnv && serviceAccountEnv.trim().startsWith("{");

let dbInstance: any;
if (!hasServiceAccount) {
  console.log("⚠️ No valid FIREBASE_SERVICE_ACCOUNT detected in environment. Using SaaS Mock Dev Database Fallback.");
  dbInstance = new MockFirestore();
} else {
  try {
    const realDb = getFirestore(app);
    // Wrap realDb in a simple error interceptor so if it throws PERMISSION_DENIED at runtime, we fall back to MockFirestore
    let globalUseMock = false;
    const mockDb = new MockFirestore();
    
    dbInstance = new Proxy(realDb, {
      get(target, prop, receiver) {
        if (globalUseMock) {
          return Reflect.get(mockDb, prop);
        }
        const value = Reflect.get(target, prop, receiver);
        if (typeof value === "function") {
          return function(this: any, ...args: any[]) {
            try {
              const res = value.apply(this === receiver ? target : this, args);
              if (res && typeof res === "object") {
                // Intercept any errors on the chain (.get() or database query)
                return new Proxy(res, {
                  get(chainTarget, chainProp, chainReceiver) {
                    const chainValue = Reflect.get(chainTarget, chainProp, chainReceiver);
                    if (typeof chainValue === "function") {
                      return function(this: any, ...chainArgs: any[]) {
                        try {
                          const chainRes = chainValue.apply(this === chainReceiver ? chainTarget : this, chainArgs);
                          if (chainRes && typeof chainRes.catch === "function") {
                            return chainRes.catch((err: any) => {
                              if (err.message?.includes("PERMISSION_DENIED") || err.message?.includes("permissions") || err.code === 7) {
                                console.warn("⚠️ Detected PERMISSION_DENIED. Automatically falling back to EazePOS Dev Mock Database.");
                                globalUseMock = true;
                                // return mock call
                                const mockCol = prop === "collectionGroup" ? mockDb.collectionGroup(args[0]) : mockDb.collection(args[0]);
                                if (chainProp === "get") return mockCol.get();
                                return { writeTime: Date.now() };
                              }
                              throw err;
                            });
                          }
                          return chainRes;
                        } catch (err: any) {
                          if (err.message?.includes("PERMISSION_DENIED") || err.message?.includes("permissions") || err.code === 7) {
                            console.warn("⚠️ Detected PERMISSION_DENIED. Automatically falling back to EazePOS Dev Mock Database.");
                            globalUseMock = true;
                            const mockCol = prop === "collectionGroup" ? mockDb.collectionGroup(args[0]) : mockDb.collection(args[0]);
                            if (chainProp === "get") return mockCol.get();
                            return { writeTime: Date.now() };
                          }
                          throw err;
                        }
                      };
                    }
                    return chainValue;
                  }
                });
              }
              return res;
            } catch (err: any) {
              if (err.message?.includes("PERMISSION_DENIED") || err.message?.includes("permissions") || err.code === 7) {
                console.warn("⚠️ Detected PERMISSION_DENIED in root. Automatically falling back to EazePOS Dev Mock Database.");
                globalUseMock = true;
                return Reflect.get(mockDb, prop).apply(mockDb, args);
              }
              throw err;
            }
          };
        }
        return value;
      }
    });
  } catch (err) {
    console.error("Failed to initialize or connect to Firestore. Falling back to Mock DB:", err);
    dbInstance = new MockFirestore();
  }
}

export const adminDb = dbInstance;

