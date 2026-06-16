import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import cookieParser from "cookie-parser";
import { adminAuth } from "./src/lib/firebase/admin";
import { requireAdminMiddleware, securityHeadersMiddleware } from "./src/lib/auth/requireAdmin";
import apiRouter from "./src/server/api";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(securityHeadersMiddleware);
  app.use(express.json());
  app.use(cookieParser());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/admin", apiRouter);

  // Session Login endpoint
  app.post("/api/session", async (req, res) => {
    const { idToken } = req.body;
    if (!idToken) {
      res.status(401).send("UNAUTHORIZED REQUEST");
      return;
    }

    try {
      const decodedIdToken = await adminAuth.verifyIdToken(idToken);
      
      // Check admin custom claim immediately upon login
      if (decodedIdToken.admin !== true) {
        res.status(403).json({ error: "Not authorized as admin" });
        return;
      }

      // Set session expiration to 5 days
      const expiresIn = 60 * 60 * 24 * 5 * 1000;
      const sessionCookie = await adminAuth.createSessionCookie(idToken, { expiresIn });

      const options = { maxAge: expiresIn, httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: "lax" as const };
      res.cookie("session", sessionCookie, options);
      res.end(JSON.stringify({ status: "success" }));
    } catch (error) {
      console.error("Session creation failed", error);
      res.status(401).send("UNAUTHORIZED REQUEST");
    }
  });

  // Session Logout endpoint
  app.post("/api/logout", (req, res) => {
    res.clearCookie("session");
    res.end(JSON.stringify({ status: "success" }));
  });

  // Get current user info
  app.get("/api/me", requireAdminMiddleware, (req, res) => {
    // We know req.adminSession exists because of the middleware
    res.json(req.adminSession);
  });


  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
