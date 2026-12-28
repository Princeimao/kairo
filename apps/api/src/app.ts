import { modelsRouter } from "./routes/models.js";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./config/env.js";
import { prisma } from "@kairo/db";
import { errorHandler } from "./middleware/error-handler.js";
import { requireAuth } from "./middleware/auth.js";
import { authRateLimiter } from "./middleware/rate-limit.js";
import { authRouter } from "./routes/auth.js";
import { runRouter } from "./routes/runs.js";
import { actionsRouter } from "./routes/actions.js";
import { skillsRouter } from "./routes/skills.js";
import { researchRouter, userResearchRouter } from "./routes/research.js";
import { scheduleRouter } from "./routes/schedules.js";
import { sandboxRouter } from "./routes/sandbox.js";
import { githubRouter, githubWebhookRouter } from "./routes/github.js";
import { conversationRouter, sessionRouter } from "./routes/sessions.js";
import { redactCredentials } from "./lib/redact.js";

export const app = express();
app.set("json replacer", redactCredentials);

app.use(helmet());
app.use(
  cors({
    origin: env.WEB_URL,
    credentials: true,
  }),
);
app.use(cookieParser());
// Keep authorization codes, state and file paths out of request logs.
morgan.token("pathname", (req) => req.url?.split("?")[0] ?? "/");
app.use(morgan(":method :pathname :status :response-time ms"));
app.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const origin = req.get("origin");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.cookies?.kairo_session && origin && origin !== new URL(env.WEB_URL).origin) {
    res.status(403).json({ error: "Origin not allowed" });
    return;
  }
  next();
});

app.use(
  "/github/webhook",
  express.raw({ type: "*/*", limit: "10mb" }),
  githubWebhookRouter,
);
app.use(express.json());

// ── Routes ──────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/auth", authRateLimiter, authRouter);
app.use("/models", modelsRouter);
app.use("/runs", runRouter);
app.use("/internal/actions", actionsRouter);
app.use("/internal/research", researchRouter);
app.use("/skills", skillsRouter);
app.use("/research", userResearchRouter);
app.use("/schedules", scheduleRouter);
app.use("/sessions", sessionRouter);
app.use("/conversations", conversationRouter);
app.use("/sandbox", sandboxRouter);
app.use("/github", githubRouter);

app.get("/protected", requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const connection = await prisma.githubConnection.findUnique({
      where: { userId: auth.user.id },
    });

    res.json({
      ok: true,
      message: "You reached a protected route.",
      userId: auth.user.id,
      username: auth.user.username,
      sessionExpiresAt: auth.session.expiresAt,
      scopes: connection?.scopes ?? null,
    });
  } catch (err) {
    next(err);
  }
});

// ── Error handling (must be last) ───────────────────────────────────
app.use(errorHandler);
