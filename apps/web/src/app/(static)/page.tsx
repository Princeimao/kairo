import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  ArrowDown,
  Plus,
  ArrowUp,
  TrainFront,
} from "lucide-react";
import { Journey } from "./journey";
import { Workspace, ModelSetup } from "./workspace";

const nav = [
  ["The journey", "workflow"],
  ["Workspace", "features"],
  ["Models", "models"],
  ["FAQ", "faq"],
];
const faq = [
  [
    "Do I need to leave my laptop on?",
    "No. The agent runs on Kairo’s cloud machine. You need a connection to send instructions, answer questions and review the result. If a task is waiting for your input, it may time out.",
  ],
  [
    "Can I work on an existing application?",
    "Yes. Install the GitHub App on the repositories you choose, then attach a repository to a task. The agent can trace a change across packages, edit files and run project commands in the workspace.",
  ],
  [
    "Does Kairo run Codex or Claude Code?",
    "Kairo currently runs OpenCode in your workspace. If you use Codex or Claude Code on your laptop, the workflow will feel familiar. You describe a task, the agent works in the repository, and you review its changes.",
  ],
  [
    "Where does my code go?",
    "Your repository is cloned into your isolated Docker workspace. The configured model provider receives requests that can include relevant code. The API server keeps the provider key outside the workspace.",
  ],
  [
    "What happens when a task finishes?",
    "For a connected repository, Kairo pushes the changes to a branch and opens a GitHub pull request. Read the diff, request edits or merge when you’re ready.",
  ],
  [
    "Who pays for model usage?",
    "If you host Kairo, your provider bills you according to the model and usage. You also cover the cost of running the cloud machine.",
  ],
];
function Brand() {
  return (
    <a className="wordmark" href="#top">
      <span aria-hidden className="orbit-logo"/>
      Kairo
    </a>
  );
}
export default function Home() {
  return (
    <>
      <header id="top">
        <Image
          className="express"
          src="/express.png"
          alt="A cream express train crossing a viaduct in the Alps"
          fill
          sizes="100vw"
          quality={75}
          priority
        />
        <nav>
          <Brand />
          <div className="links">
            {nav.map(([label, id]) => (
              <a key={id} href={"#" + id}>
                {label}
              </a>
            ))}
          </div>
          <Link className="sign" href="/login">
            Sign in <ArrowUpRight size={17} />
          </Link>
        </nav>
        <div className="intro">
          <h1>
            Laptop closed.
            <br />
            <em>Still coding.</em>
          </h1>
          <p>
            Give your agent a task from your phone. Kairo runs it on a cloud
            machine with your full repo, so you can review the code wherever you
            are.
          </p>
          <div className="actions">
            <Link className="ticket" href="/login">
              Start coding <ArrowUpRight size={19} />
            </Link>
            <a href="#workflow">
              See how it works <ArrowDown size={17} />
            </a>
          </div>
        </div>
      </header>
      <Journey />
      <Workspace />
      <ModelSetup />
      <section className="spread" id="faq">
        <div>
          <h2>
            Before you
            <br />
            <em>head out.</em>
          </h2>
        </div>
        <div>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={20} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer>
        <div>
          <TrainFront size={32} />
          <h2>
            Next stop, <em>your repo.</em>
          </h2>
          <Link className="ticket" href="/login">
            Continue with GitHub <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="bottom">
          <Brand />
          <div className="links">
            {nav.map(([name, id]) => (
              <a key={id} href={"#" + id}>
                {name}
              </a>
            ))}
          </div>
          <a href="#top">
            Back to top <ArrowUp size={17} />
          </a>
        </div>
      </footer>
    </>
  );
}
