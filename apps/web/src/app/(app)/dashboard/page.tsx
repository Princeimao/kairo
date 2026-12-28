"use client";
import { useEffect, useState, useRef } from "react";
import {ModelPicker,useAccount} from "@/components/account";
import Link from "next/link";
import { gsap } from "gsap";
import {
  ArrowUpRight,
  GitPullRequest,
  Settings2,
  Terminal,
} from "lucide-react";
import { apiFetch, runs, type PublicUser, type RunSummary } from "@/lib/api";

export default function DashboardPage() {
  const root = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [history, setHistory] = useState<RunSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    apiFetch<{ user: PublicUser }>("/auth/me")
      .then((r) => {
        if (live) setUser(r.user);
      })
      .catch(() => undefined);
    runs
      .list()
      .then((data) => {
        if (live) setHistory(data);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(".dash-art", {
        backgroundPositionX: "20%",
        duration: 1.1,
        ease: "power3.out",
      });
      gsap.from(".metric, .history", {
        opacity: 0,
        y: 14,
        stagger: 0.07,
        duration: 0.5,
        ease: "power2.out",
      });
    }, root);
    return () => ctx.revert();
  }, []);
  const {open}=useAccount();
  const summary = [
    ["Recent runs", history?.length],
    ["Succeeded", history?.filter((r) => r.status === "SUCCEEDED").length],
    ["Pull requests", history?.filter((r) => r.prUrl).length],
  ];
  return (
    <div className="desk" ref={root}>
      <section className="dash-art">
        <h1>
          Welcome back
          {user && (
            <>
              ,<br />
              <em>{user.name || user.username}</em>
            </>
          )}
        </h1>
        <Link href="/agent">
          Open agent <ArrowUpRight size={18} />
        </Link>
      </section>
      <div className="dash-picker"><div><strong>Workspace model</strong><small>Used for your next message</small></div><ModelPicker/><button aria-label="Manage models" onClick={()=>open("Models")}><Settings2 size={18}/></button></div>
      <div className="metrics">
        {summary.map(([title, value]) => (
          <div key={title} className="metric">
            <strong>{value ?? "—"}</strong>
            {title}
          </div>
        ))}
      </div>
      <section className="history">
        <div className="history-title">
          <h2>Recent runs</h2>
          <button onClick={()=>open("Schedules")}>Schedules</button>
        </div>
        {error ? (
          <p role="alert">
            Couldn’t load runs.{" "}
            <button
              className="cursor-pointer underline"
              onClick={() => {
                setError(false);
                retry(attempt + 1);
              }}
            >
              Retry
            </button>
          </p>
        ) : !history ? (
          <p>Loading runs…</p>
        ) : !history.length ? (
          <p>
            No runs yet.{" "}
            <Link className="underline" href="/agent">
              Start your first task
            </Link>
          </p>
        ) : (
          history.map((r) => {
            const task = (
              <>
                <strong>{r.prompt || r.mode}</strong>
                <small>
                  {r.repoFullName || "Workspace"} ·{" "}
                  {new Date(r.createdAt).toLocaleDateString()} ·{" "}
                  {r.tokensIn.toLocaleString()} in /{" "}
                  {r.tokensOut.toLocaleString()} out tokens
                </small>
              </>
            );
            return (
              <article key={r.id}>
                <Terminal size={19} />
                {r.conversationId ? (
                  <Link href={"/agent/" + r.conversationId}>{task}</Link>
                ) : (
                  <div>{task}</div>
                )}
                {r.prUrl && /^https:\/\/github\.com\//.test(r.prUrl) && (
                  <a href={r.prUrl} aria-label="View pull request">
                    <GitPullRequest size={18} />
                  </a>
                )}
                <span>{r.status.toLowerCase()}</span>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
