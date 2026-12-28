import { Router, type Request } from "express";
import { prisma } from "@kairo/db";
import { DockerWorkspace, containerNameFor, llmTokenFor, llmTokenHash } from "@kairo/sandbox";
import { AppError } from "../middleware/error-handler.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "express-rate-limit";
import { workspaceFiles } from "../lib/workspace-files.js";

export const sandboxRouter = Router();

sandboxRouter.get(
  "/files",
  requireAuth,
  rateLimit({
    windowMs: 60_000,
    limit: 90,
    keyGenerator: authenticatedUser,
  }),
  async (req, res, next) => {
    try {
      res.json(await workspaceFiles(authenticatedUser(req), req.query.path));
    } catch (error) {
      next(error);
    }
  },
);

function authenticatedUser(req: Request): string {
  const id = req.auth?.user.id;
  if (!id) throw new AppError(401, "Authentication required");
  return id;
}

sandboxRouter.get(
  "/sandbox",
  requireAuth,
  async (req, res, next) => {
    try {
      const userId = authenticatedUser(req);
      const workspace = new DockerWorkspace(userId);
      const status = await workspace.status();
      const record = await prisma.sandbox
        .findUnique({ where: { userId } })
        .catch(() => null);
      res.json({
        running: status.running,
        image: status.image,
        volumeName: status.volumeName,
        containerName: status.containerName,
        lastActiveAt: record?.lastActiveAt.toISOString() ?? null,
      });
    } catch (err) {
      next(err);
    }
  },
);

sandboxRouter.post(
  "/sandbox/start",
  requireAuth,
  async (req, res, next) => {
    try {
      const userId = authenticatedUser(req);
      const workspace = new DockerWorkspace(userId);
      const running = await workspace.ensureRunning();
      await prisma.sandbox
        .upsert({
          where: { userId },
          create: {
            userId,
            image: running.image,
            volumeName: running.volumeName,
            containerName: running.containerName,
            llmTokenHash: llmTokenHash(llmTokenFor(containerNameFor(userId))),
          },
          update: {
            lastActiveAt: new Date(),
            image: running.image,
            llmTokenHash: llmTokenHash(llmTokenFor(containerNameFor(userId))),
          },
        })
        .catch(() => undefined);
      res.status(202).json({
        ok: true,
        running: true,
        image: running.image,
        volumeName: running.volumeName,
        containerName: running.containerName,
      });
    } catch (err) {
      next(err);
    }
  },
);

sandboxRouter.post(
  "/sandbox/stop",
  requireAuth,
  async (req, res, next) => {
    try {
      const workspace = new DockerWorkspace(authenticatedUser(req));
      await workspace.stop();
      res.json({ ok: true, running: false });
    } catch (err) {
      next(err);
    }
  },
);
