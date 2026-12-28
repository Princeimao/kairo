import { hkdfSync } from "node:crypto";
import { prisma } from "@kairo/db";
import { encryptionKey } from "../config/env.js";
import { encryptSecret, decryptSecret } from "./crypto.js";
import { AppError } from "../middleware/error-handler.js";

// Only server-controlled HTTPS destinations can receive Authorization headers.
export const destinations = new Map([
  ["OpenAI", "https://api.openai.com/v1/chat/completions"],
  ["OpenRouter", "https://openrouter.ai/api/v1/chat/completions"],
  ["Groq", "https://api.groq.com/openai/v1/chat/completions"],
  ["DeepSeek", "https://api.deepseek.com/chat/completions"],
  ["Mistral", "https://api.mistral.ai/v1/chat/completions"],
  [
    "Gemini",
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  ],
]);

export const publicFields = {
  id: true,
  provider: true,
  modelId: true,
} as const;

type Binding = {
  id: string;
  userId: string;
  provider: string;
  modelId: string;
};
// Domain separation also binds ciphertext to its owner, record and destination.
function recordKey(row: Binding) {
  return Buffer.from(
    hkdfSync(
      "sha256",
      encryptionKey,
      row.id,
      JSON.stringify(["kairo.model.v1", row.userId, row.provider, row.modelId]),
      32,
    ),
  );
}

export function sealKey(row: Binding, value: string) {
  return encryptSecret(value, recordKey(row));
}

export async function ownedModel(userId: string, ref?: string) {
  const row = await prisma.userModel.findFirst({
    where: { userId, id: ref },
    select: publicFields,
    orderBy: [{ selectedAt: "desc" }, { id: "asc" }],
  });
  if (!row)
    throw new AppError(
      400,
      "Choose a saved model in Settings before starting a task.",
    );
  return row;
}

export async function resolveUpstream(
  userId: string,
  ref: string,
  requested: string,
) {
  if (requested !== "private-" + ref) return null;
  const row = await prisma.userModel.findFirst({ where: { userId, id: ref } });
  if (!row) return null;
  const url = destinations.get(row.provider);
  if (!url) return null;
  return {
    url,
    model: row.modelId,
    key: decryptSecret(row.encryptedKey, recordKey(row)),
  };
}
