import { randomUUID } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "@kairo/db";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error-handler.js";
import { destinations, publicFields, sealKey } from "../lib/models.js";

export const modelsRouter = Router();
modelsRouter.use(requireAuth);
modelsRouter.use(
  rateLimit({
    windowMs: 60000,
    limit: 90,
    keyGenerator: (req) => req.auth!.user.id,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

const keySchema = z
  .string()
  .trim()
  .min(12)
  .max(2048)
  .regex(/^[!-~]+$/);
const createSchema = z
  .object({
    provider: z.string().refine((name) => destinations.has(name)),
    modelId: z
      .string()
      .trim()
      .max(160)
      .regex(/^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/),
    apiKey: keySchema,
  })
  .strict();

modelsRouter.get("/", async (req, res) => {
  const models = await prisma.userModel.findMany({
    where: { userId: req.auth!.user.id },
    select: publicFields,
    orderBy: [{ selectedAt: "desc" }, { id: "asc" }],
  });
  res.json({ models, providers: [...destinations.keys()] });
});

modelsRouter.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success)
    throw new AppError(400, "Check the provider, model ID and API key.");
  const { modelId, provider, apiKey } = parsed.data;
  if (modelId.includes(apiKey) || /^(sk-|gsk_|AIza)/.test(modelId))
    throw new AppError(400, "Enter the model ID, not a credential.");
  const row = {
    id: randomUUID(),
    userId: req.auth!.user.id,
    provider,
    modelId,
  };
  try {
    const model = await prisma.userModel.create({
      data: { ...row, encryptedKey: sealKey(row, apiKey) },
      select: publicFields,
    });
    res.status(201).json({ model });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002")
      throw new AppError(
        409,
        "This model is already saved. Use Replace key to change its key.",
      );
    throw error;
  }
});

// Selection never accepts a user id, provider, target URL or model name.
modelsRouter.patch("/:id", async (req, res) => {
  const input = z
    .union([
      z.object({ select: z.literal(true) }).strict(),
      z.object({ apiKey: keySchema }).strict(),
    ])
    .safeParse(req.body);
  if (!input.success) throw new AppError(400, "Invalid model change.");
  const where = { id: req.params.id, userId: req.auth!.user.id };
  const row = await prisma.userModel.findFirst({ where, select: publicFields });
  if (!row) throw new AppError(404, "Model not found.");
  const data =
    "apiKey" in input.data
      ? {
          encryptedKey: sealKey(
            { ...row, userId: where.userId },
            input.data.apiKey,
          ),
        }
      : { selectedAt: new Date() };
  const result = await prisma.userModel.updateMany({ where, data });
  if (!result.count) throw new AppError(404, "Model not found.");
  res.json({ model: row });
});

modelsRouter.delete("/:id", async (req, res) => {
  const where = { id: req.params.id, userId: req.auth!.user.id };
  await prisma.$transaction(async (tx) => {
    const result = await tx.userModel.deleteMany({ where });
    if (!result.count) throw new AppError(404, "Model not found.");
    await tx.scheduledRun.updateMany({
      where: { userId: where.userId, modelRef: where.id },
      data: { active: false, modelRef: null },
    });
  });
  res.status(204).end();
});
