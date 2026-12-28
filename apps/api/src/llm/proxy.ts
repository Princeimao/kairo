import http from "node:http";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import express, { type Request, type Response } from "express";
import { prisma } from "@kairo/db";
import { DockerWorkspace } from "@kairo/sandbox";
import { resolveUpstream } from "../lib/models.js";
import { env } from "../config/env.js";

// Only the proxy opens credentials. Sandbox requests carry a model alias.
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 10 * 60 * 1000;
const ACTIVE_RUN_GRACE_MS = 15 * 60 * 1000;
const MAX_OUTPUT_TOKENS = 8_192;
const ROOT = "/internal/llm";

interface Authed {
  userId: string;
  runId: string;
  modelRef: string;
}

/** OpenCode replays assistant turns with OpenRouter-style reasoning fields
 * (`reasoning_content`, `reasoning`, `reasoning_details`). Upstreams that
 * validate strictly (Groq returns 400 "property 'reasoning_content' is
 * unsupported") reject the whole request on follow-up turns — drop the fields
 * before forwarding; no provider needs them on input. */
const REASONING_FIELDS = [
  "reasoning_content",
  "reasoning",
  "reasoning_details",
];

function stripReasoningFields(body: Record<string, unknown>): void {
  const messages = body.messages;
  if (!Array.isArray(messages)) return;
  for (const entry of messages) {
    if (entry === null || typeof entry !== "object") continue;
    const message = entry as Record<string, unknown>;
    for (const field of REASONING_FIELDS) {
      delete message[field];
    }
  }
}

function deny(
  res: Response,
  status: number,
  code: string,
  message: string,
): void {
  res.status(status).json({ error: { message, type: code } });
}

/**
 * Proves a request carries a valid per-container sandbox token: bearer →
 * Sandbox row → container running → active run. Shared with
 * /internal/actions/* (same trust model as the LLM proxy).
 */
export async function authenticate(req: Request): Promise<Authed | null> {
  const header = req.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (token === "") return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const sandbox = await prisma.sandbox.findUnique({
    where: { llmTokenHash: hash },
  });
  if (sandbox === null) return null;
  const running = await new DockerWorkspace(sandbox.userId).status();
  if (!running.running) return null;
  const runs = await prisma.agentRun.findMany({
    take: 2,
    select: { id: true, modelRef: true },
    where: {
      userId: sandbox.userId,
      status: "RUNNING",
      createdAt: { gte: new Date(Date.now() - ACTIVE_RUN_GRACE_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  const run = runs[0];
  if (runs.length !== 1 || !run?.modelRef) return null;
  return { userId: sandbox.userId, runId: run.id, modelRef: run.modelRef };
}

function collectRawBody(
  req: Request,
  res: Response,
  next: (error?: unknown) => void,
): void {
  const chunks: Buffer[] = [];
  let size = 0;
  req.on("data", (chunk: Buffer) => {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      deny(res, 413, "payload_too_large", "request body too large");
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on("end", () => {
    (req as Request & { rawBody?: Buffer }).rawBody = Buffer.concat(chunks);
    next();
  });
  req.on("error", (error) => next(error));
}

function readRawBody(req: Request): Buffer {
  return (req as Request & { rawBody?: Buffer }).rawBody ?? Buffer.alloc(0);
}

/** Incremental SSE scanner that captures `usage` objects, then forwards. */
function teeWithUsage(
  upstream: Readable,
  onUsage: (usage: {
    prompt_tokens?: number;
    completion_tokens?: number;
  }) => void,
): Readable {
  let pending = "";
  return upstream.map((chunk: Buffer) => {
    pending += chunk.toString("utf8");
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "" || payload === "[DONE]") continue;
      try {
        const parsed = JSON.parse(payload) as {
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        if (parsed.usage) onUsage(parsed.usage);
      } catch {
        // partial/unrelated line — not every data line is JSON
      }
    }
    return chunk;
  });
}

async function applyUsage(
  runId: string,
  usage: { prompt_tokens?: number; completion_tokens?: number },
): Promise<void> {
  const tokensIn = usage.prompt_tokens ?? 0;
  const tokensOut = usage.completion_tokens ?? 0;
  if (tokensIn <= 0 && tokensOut <= 0) return;
  await prisma.agentRun
    .update({
      where: { id: runId },
      data: {
        tokensIn: { increment: tokensIn },
        tokensOut: { increment: tokensOut },
      },
    })
    .catch(() => undefined);
}

async function handleModels(req: Request, res: Response) {
  const auth = await authenticate(req);
  if (!auth) return deny(res, 401, "invalid_token", "No active workspace");
  const model = await prisma.userModel.findFirst({
    where: { userId: auth.userId, id: auth.modelRef },
    select: { id: true },
  });
  res.json({
    object: "list",
    data: model
      ? [
          {
            id: "private-" + model.id,
            object: "model",
            created: 0,
            owned_by: "kairo-proxy",
          },
        ]
      : [],
  });
}

async function handleChat(req: Request, res: Response): Promise<void> {
  const startedAt = Date.now();
  const authed = await authenticate(req);
  if (authed === null) {
    deny(
      res,
      401,
      "invalid_token",
      "sandbox token, container, or active run not valid",
    );
    return;
  }
  const raw = readRawBody(req);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
  } catch {
    deny(res, 400, "invalid_json", "request body is not JSON");
    return;
  }

  if (!body || typeof body !== "object" || Array.isArray(body))
    return deny(res, 400, "invalid_json", "Expected object");
  stripReasoningFields(body);

  const model = typeof body.model === "string" ? body.model : "";
  const target = await resolveUpstream(authed.userId, authed.modelRef, model);
  if (!target)
    return deny(
      res,
      403,
      "model_not_allowed",
      "Model unavailable for this task",
    );
  // Never relay routing overrides, fallback models, custom keys or URLs.
  const allowed = new Set([
    "messages",
    "tools",
    "tool_choice",
    "parallel_tool_calls",
    "temperature",
    "top_p",
    "stop",
    "stream",
    "max_tokens",
    "max_completion_tokens",
    "response_format",
    "frequency_penalty",
    "presence_penalty",
    "seed",
    "reasoning_effort",
  ]);
  body = Object.fromEntries(
    Object.entries(body).filter(([field]) => allowed.has(field)),
  );
  body.model = target.model;

  // Cap output size and guarantee a usage chunk on streamed responses.
  if (
    typeof body.max_tokens === "number" &&
    body.max_tokens > MAX_OUTPUT_TOKENS
  ) {
    body.max_tokens = MAX_OUTPUT_TOKENS;
  }
  const streaming = body.stream === true;
  if (streaming) {
    body.stream_options = {
      ...(body.stream_options as object | undefined),
      include_usage: true,
    };
  }
  const payload = Buffer.from(JSON.stringify(body), "utf8");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  res.on("close", () => controller.abort());

  try {
    const upstream = await fetch(target.url, {
      redirect: "error",
      method: "POST",
      headers: {
        authorization: `Bearer ${target.key}`,
        "content-type": "application/json",
        ...(streaming ? { accept: "text/event-stream" } : {}),
      },
      body: payload,
      signal: controller.signal,
    });

    if (!upstream.ok) {
      await upstream.body?.cancel();
      return deny(
        res,
        upstream.status,
        "provider_error",
        "Provider rejected the request. Check model access, key and usage limits.",
      );
    }
    res.status(upstream.status);
    const contentType = upstream.headers.get("content-type");
    if (contentType) res.setHeader("content-type", contentType);

    if (upstream.body === null) {
      res.end();
      return;
    }

    const web = Readable.fromWeb(
      upstream.body as Parameters<typeof Readable.fromWeb>[0],
    );
    let stream: Readable;
    if (streaming || (contentType ?? "").includes("text/event-stream")) {
      stream = teeWithUsage(web, (usage) => {
        void applyUsage(authed.runId, usage);
      });
    } else {
      // Non-streaming: buffer small JSON replies to read usage, stream the rest.
      const chunks: Buffer[] = [];
      let size = 0;
      stream = web.map((chunk: Buffer) => {
        chunks.push(chunk);
        size += chunk.length;
        return chunk;
      });
      stream.on("end", () => {
        if (size > 8 * 1024 * 1024) return;
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
            usage?: { prompt_tokens?: number; completion_tokens?: number };
          };
          if (parsed.usage) void applyUsage(authed.runId, parsed.usage);
        } catch {
          /* not JSON — nothing to account */
        }
      });
    }

    stream.on("error", () => controller.abort());
    stream.pipe(res);
    console.log(
      `[llm] model=${model} user=${authed.userId} run=${authed.runId} status=${upstream.status} ms=${Date.now() - startedAt}`,
    );
  } catch {
    if (!res.headersSent) {
      const message = controller.signal.aborted
        ? "upstream timed out or client disconnected"
        : "Model service unavailable";
      deny(res, 502, "upstream_error", message);
      return;
    }
    res.destroy();
  } finally {
    clearTimeout(timeout);
  }
}

/** Boots the proxy on LLM_PROXY_PORT; returns the server for shutdown. */
export function startLlmProxy(): http.Server {
  const proxy = express();
  proxy.disable("x-powered-by");
  proxy.use(ROOT, collectRawBody);
  proxy.post(`${ROOT}/v1/chat/completions`, handleChat);
  proxy.get(`${ROOT}/v1/models`, handleModels);
  proxy.use(ROOT, (req, res) => {
    deny(res, 404, "not_found", `unsupported proxy path: ${req.path}`);
  });
  proxy.use(
    (
      _err: unknown,
      _req: Request,
      res: Response,
      _next: express.NextFunction,
    ) => {
      if (!res.headersSent)
        deny(res, 502, "proxy_error", "Could not route model request");
      else res.destroy();
    },
  );
  return proxy.listen(env.LLM_PROXY_PORT, env.LLM_PROXY_HOST, () => {
    console.log(
      `[llm] proxy listening on ${env.LLM_PROXY_HOST}:${env.LLM_PROXY_PORT}`,
    );
  });
}
