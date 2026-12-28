"use client";
import { useState } from "react";
import {
  Copy,
  FolderOpen,
  GitPullRequest,
  Terminal,
  GitBranch,
  SquareStack,
} from "lucide-react";
const views = [
  [
    FolderOpen,
    "Files",
    "Read the existing code",
    "Kairo follows a booking from the web app to the API and the worker that sends tickets.",
    `apps/
  web/
    checkout/confirm.tsx
  api/
    routes/bookings.ts
  worker/
    send-ticket.ts
packages/
  db/
    bookings.ts
    bookings.test.ts`,
  ],
  [
    Terminal,
    "Tests",
    "Run the project’s own tests",
    "The agent runs commands in your workspace. Check the output from your browser and ask it to cover another case.",
    `$ npm test -- bookings

✓ Creates a new booking
✓ Reuses the booking on retry
✓ Sends only one ticket
✓ Allows a second purchase

4 passed   0 failed`,
  ],
  [
    GitPullRequest,
    "Diff",
    "Review it on GitHub",
    "Kairo opens a pull request for the connected repo. You can read the patch and decide whether to merge.",
    `@@ routes/bookings.ts

- const booking = await create(order)
- await queueTicket(booking)
+ const { booking, created } =
+   await findOrCreate(order.id, order)
+ if (created) {
+   await queueTicket(booking)
+ }

  return booking`,
  ],
] as const;

export function Workspace() {
  const [view, open] = useState(0);
  const [, , title, body, code] = views[view];
  return (
    <section id="features" className="spread">
      <div>
        <h2>
          Your whole repo.
          <br />
          <em>One cloud machine.</em>
        </h2>
        <p>
          Already using Codex or Claude Code at your desk? Take that same way of
          working on the road. Kairo runs OpenCode in your own isolated
          workspace, with the files, shell and Git history of your existing
          application.
        </p>
        <div className="view-list">
          {views.map(([Icon, label, heading], i) => (
            <button
              key={label}
              aria-pressed={i === view}
              onClick={() => open(i)}
            >
              <Icon size={20} />
              {heading}
            </button>
          ))}
        </div>
      </div>
      <figure aria-live="polite">
        <div className="sample">
          <div>
            <GitBranch size={17} />
            rail / booking-service <small>Example</small>
          </div>
          <pre key={view}>
            {code.split("\n").map((line, i) => (
              <span key={i} data-mark={line[0]}>
                {line}
                {"\n"}
              </span>
            ))}
          </pre>
        </div>
        <figcaption>
          <strong>{title}</strong>
          <p>{body}</p>
        </figcaption>
      </figure>
    </section>
  );
}

const providers = [
  [
    "OpenRouter",
    "https://openrouter.ai/api/v1",
    "nvidia/nemotron-3.5-super-vl:free",
  ],
  ["OpenAI", "https://api.openai.com/v1", "gpt-4.1"],
  ["Custom", "https://models.example.com/v1", "my-coding-model"],
];
export function ModelSetup() {
  const [choice, choose] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [, url, model] = providers[choice];
  const config = [
    "# API server",
    "NEBIUS_BASE_URL=" + url,
    "NEBIUS_API_KEY=replace_with_your_key",
    "LLM_MODEL_ALLOWLIST=" + model,
    "",
    "# Worker",
    "OPENCODE_MODEL=" + model,
  ].join("\n");
  async function copy() {
    try {
      await navigator.clipboard.writeText(config);
      setFeedback("Copied");
    } catch {
      setFeedback("Select the text above to copy it manually.");
    }
  }
  return (
    <section id="models" className="spread">
      <div>
        <SquareStack size={32} />
        <h2>
          Bring your
          <br />
          <em>own model.</em>
        </h2>
        <p>
          OpenCode runs the tools. Your model guides the edits. Connect an
          OpenAI-compatible provider to Kairo and choose which models your
          workspace can use.
        </p>
        <p>
          If you host Kairo, pick a template, replace the examples in your
          server and worker environment files, then restart the services.
        </p>
      </div>
      <div className="template">
        <div className="options">
          {providers.map(([name], i) => (
            <button
              key={name}
              aria-pressed={choice === i}
              onClick={() => {
                choose(i);
                setFeedback("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <pre>{config}</pre>
        <button className="copy" onClick={copy}>
          <span aria-live="polite">{feedback || "Copy example"}</span>
          <Copy size={17} />
        </button>
      </div>
    </section>
  );
}
