import { describe, it } from "node:test";
import assert from "node:assert";
import { requireRole, createRateLimiter, securityHeadersMiddleware } from "../src/lib/auth/requireAdmin";
import { Request, Response } from "express";

// Mock helper factories
function createMockRequest(session?: any): Request {
  return {
    adminSession: session,
    ip: "127.0.0.1",
  } as unknown as Request;
}

function createMockResponse(): Response {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let jsonResult: any = null;

  return {
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return this;
    },
    getHeader(name: string) {
      return headers.get(name);
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(obj: any) {
      jsonResult = obj;
      return this;
    },
    get headers() {
      return headers;
    },
    get statusCode() {
      return statusCode;
    },
    get jsonResult() {
      return jsonResult;
    }
  } as unknown as Response;
}

describe("RBAC and Middleware Verification", () => {
  it("should configure proper security headers and Content-Security-Policy", () => {
    const req = createMockRequest();
    const res = createMockResponse();
    let nextCalled = false;

    securityHeadersMiddleware(req, res, () => {
      nextCalled = true;
    });

    assert.ok(nextCalled);
    assert.strictEqual(res.getHeader("X-Content-Type-Options"), "nosniff");
    assert.strictEqual(res.getHeader("X-XSS-Protection"), "1; mode=block");
    const csp = res.getHeader("Content-Security-Policy");
    assert.ok(typeof csp === "string" && csp.includes("default-src"));
  });

  it("should block requests when lacking of appropriate session", () => {
    const req = createMockRequest(undefined);
    const res = createMockResponse();
    let nextCalled = false;

    const middleware = requireRole(["support"]);
    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, false);
    assert.strictEqual((res as any).statusCode, 401);
  });

  it("should allow superadmin role unconditionally on sub-scopes", () => {
    const req = createMockRequest({
      uid: "test-admin",
      role: "superadmin",
      admin: true
    });
    const res = createMockResponse();
    let nextCalled = false;

    const middleware = requireRole(["support"]);
    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.ok(nextCalled);
    assert.strictEqual((res as any).statusCode, 200);
  });

  it("should trigger rate-limiting response on repetitive calls over the threshold", () => {
    const req = createMockRequest({ email: "spammer@trial.com" });
    const middleware = createRateLimiter(2, 60000);

    // Call 1
    const res1 = createMockResponse();
    let next1 = false;
    middleware(req, res1, () => { next1 = true; });
    assert.ok(next1);

    // Call 2
    const res2 = createMockResponse();
    let next2 = false;
    middleware(req, res2, () => { next2 = true; });
    assert.ok(next2);

    // Call 3 (should block)
    const res3 = createMockResponse();
    let next3 = false;
    middleware(req, res3, () => { next3 = true; });
    assert.strictEqual(next3, false);
    assert.strictEqual((res3 as any).statusCode, 429);
  });
});
