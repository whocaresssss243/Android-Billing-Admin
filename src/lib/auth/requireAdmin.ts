import { Request, Response, NextFunction } from "express";
import { adminAuth } from "../firebase/admin";

export interface AdminSession {
  uid: string;
  email: string | undefined;
  role: "superadmin" | "support" | "analyst";
  admin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      adminSession?: AdminSession;
    }
  }
}

// Global In-Memory Rate Limiter Map
interface RateLimitBucket {
  count: number;
  resetTime: number;
}
const rateLimitCache = new Map<string, RateLimitBucket>();

/**
 * Creates custom in-memory transactional rate limiters for Express.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const id = req.adminSession?.email || req.ip || "anonymous";
    const now = Date.now();
    const bucket = rateLimitCache.get(id);

    if (!bucket || now > bucket.resetTime) {
      rateLimitCache.set(id, {
        count: 1,
        resetTime: now + windowMs,
      });
      next();
      return;
    }

    if (bucket.count >= limit) {
      res.status(429).json({
        error: `Too many requests. Limit is ${limit} per window. Please try again later.`,
        retryAfterMs: Math.max(0, bucket.resetTime - now),
      });
      return;
    }

    bucket.count++;
    next();
  };
}

/**
 * Applies security best practice headers and CSP
 */
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  
  // We allow SAMEORIGIN and we don't completely block framing because the preview iframe relies on it.
  res.setHeader("X-Frame-Options", "SAMEORIGIN");

  // Modern CSP policy
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self' *; " + 
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' *; " +
    "style-src 'self' 'unsafe-inline' *; " +
    "font-src 'self' data: *; " +
    "img-src 'self' data: blob: *; " +
    "connect-src 'self' *; " +
    "frame-src 'self' data: *;"
  );

  next();
}

export async function requireAdminMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  // Direct authentication bypass enabled as requested
  req.adminSession = {
    uid: "bypass-superadmin-uid",
    email: "operator-bypass@eazepos.com",
    role: "superadmin",
    admin: true,
  };
  next();
}

export function requireRole(minRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.adminSession) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (req.adminSession.role === "superadmin") {
      next(); // Superadmin can access everything
      return;
    }

    if (!minRoles.includes(req.adminSession.role)) {
      res.status(403).json({ error: "Forbidden: Insufficient role" });
      return;
    }

    next();
  };
}

