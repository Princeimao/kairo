"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  FileCode2,
  FolderOpen,
  Folder, ChevronRight, Copy, Check,
  LockKeyhole,
  PanelRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type Listing = { files: string[]; limited: boolean };
type TreeProps = {
  paths: string[];
  selected: string;
  select: (path: string) => void;
  expand: boolean;
};

function Tree({ paths, selected, select, expand }: TreeProps) {
  const folders = new Map<string, string[]>();
  const files: string[] = [];
  for (const path of paths) {
    const slash = path.indexOf("/");
    if (slash < 0) files.push(path);
    else {
      const folder = path.slice(0, slash);
      if (!folders.has(folder)) folders.set(folder, []);
      folders.get(folder)!.push(path.slice(slash + 1));
    }
  }
  return (
    <>
      {Array.from(folders, ([folder, children]) => (
        <details key={folder} open={expand}>
          <summary className="cursor-pointer truncate rounded px-2 py-1.5 hover:bg-white/5 marker:text-neutral-500">
            <ChevronRight size={13}/><Folder size={15}/><span>{folder}</span>
          </summary>
          <div className="ml-3 border-l border-white/10 pl-1">
            <Tree
              paths={children}
              expand={expand}
              selected={
                selected.startsWith(folder + "/")
                  ? selected.slice(folder.length + 1)
                  : ""
              }
              select={(name) => select(folder + "/" + name)}
            />
          </div>
        </details>
      ))}
      {files.map((name) => (
        <button
          type="button"
          key={name}
          title={name}
          aria-current={name === selected}
          onClick={() => select(name)}
          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-white/5 aria-current:bg-sky-400/10 aria-current:text-sky-300"
        >
          <FileCode2 className="size-4 shrink-0 text-neutral-400" />
          <span className="truncate">{name}</span>
        </button>
      ))}
    </>
  );
}

function useWorkspace<T>(url: string, revision: number) {
  const [result, setResult] = useState<{
    url: string;
    revision: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    apiFetch<T>(url, { signal: controller.signal, cache: "no-store" })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ url, revision, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ url, revision, error: error.message });
      });
    return () => controller.abort();
  }, [url, revision]);
  return result?.url === url && result.revision === revision
    ? result
    : undefined;
}

function Browser({ edits, close }: { edits: string[]; close: () => void }) {
  const [copied,copy]=useState("");
  const [filter, setFilter] = useState("");
  const [selected, select] = useState("");
  const [revision, refresh] = useState(0);
  const listing = useWorkspace<Listing>("/sandbox/files", revision);
  const preview = useWorkspace<{ content: string }>(
    selected ? "/sandbox/files?path=" + encodeURIComponent(selected) : "",
    revision,
  );
  const query = filter.trim().toLowerCase();
  const files = (listing?.data?.files ?? [])
    .filter((p) => p.toLowerCase().includes(query))
    .sort();
  const touched = new Set(
    edits.map((path) => path.replace(/^(\/workspace\/|\.\/)/, "")),
  );
  const changed = files.filter(
    (p) => touched.has(p) || (p.startsWith("repo/") && touched.has(p.slice(5))),
  );
  const tree = { selected, select, expand: !!query };
  return (
    <div className="file-layout flex h-full flex-col text-sm">
      <header className="flex items-center gap-3 border-b border-white/10 p-3">
        {selected && (
          <button
            aria-label="Back to files"
            className="p-1 sm:hidden"
            onClick={() => select("")}
          >
            <ArrowLeft size={18} />
          </button>
        )}
        <div className="flex min-w-0 items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5">
          <FolderOpen size={16} className="shrink-0" />
          <span className="truncate" title={selected}>
            {selected || "Workspace files"}
          </span>
        </div>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          <LockKeyhole size={13} />
          Read only
        </span>
        {preview?.data&&<button aria-label="Copy file" onClick={async()=>{try{await navigator.clipboard.writeText(preview.data.content);copy(selected);setTimeout(()=>copy(""),1800)}catch{copy("error")}}}>{copied===selected?<Check size={16}/>:copied==="error"?"Copy failed":<Copy size={16}/>}</button>}
        <button
          aria-label="Refresh files"
          onClick={() => refresh((n) => n + 1)}
          className="rounded p-1 hover:bg-white/10"
        >
          <RefreshCw size={16} />
        </button>
        <button
          aria-label="Close workspace"
          onClick={close}
          className="rounded p-1 hover:bg-white/10"
        >
          <X size={18} />
        </button>
      </header>
      <div className="flex flex-row-reverse min-h-0 flex-1">
        <section
          className={
            "min-w-0 flex-1 overflow-auto " +
            (selected ? "" : "hidden sm:block")
          }
        >
          {!selected ? (
            <div className="grid h-full place-content-center justify-items-center gap-2 p-6 text-center text-neutral-400">
              <FolderOpen size={38} strokeWidth={1.3} />
              <strong className="text-base text-white">Open file</strong>
              Select a file from the workspace tree.
            </div>
          ) : preview?.data ? (
            <pre className="w-max min-w-full py-4 font-mono text-[13px] leading-6 [tab-size:2]">
              {preview.data.content.split("\n").map((line, i) => (
                <div key={i} className="pr-6 hover:bg-white/5">
                  <span
                    aria-hidden
                    className="mr-5 inline-block w-14 select-none text-right text-neutral-500"
                  >
                    {i + 1}
                  </span>
                  {line}
                </div>
              ))}
            </pre>
          ) : (
            <p role="status" className="p-5 text-neutral-400">
              {preview?.error ?? "Loading preview…"}
            </p>
          )}
        </section>
        <aside
          className={
            "w-full overflow-auto border-r border-white/10 px-3 pb-6 sm:block sm:w-[min(36%,22rem)] " +
            (selected ? "hidden" : "")
          }
        >
          <label className="sticky top-0 flex items-center gap-2 bg-[#191919] py-3">
            <Search className="absolute left-3 size-4 text-neutral-400" />
            <input
              type="search"
              aria-label="Filter files"
              placeholder="Filter files…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full rounded-full border border-white/15 py-1.5 pl-9 pr-3 focus:outline-sky-400"
            />
          </label>
          {listing?.data ? (
            <>
              <details open className="border-b border-white/10 pb-2">
                <summary className="cursor-pointer py-2 font-medium">
                  Changed files{" "}
                  <span className="text-neutral-400">{changed.length}</span>
                </summary>
                {changed.length ? (
                  <Tree {...tree} paths={changed} expand />
                ) : (
                  <p className="px-3 py-2 text-xs text-neutral-400">
                    {query ? "No matching edits" : "No edits in this run"}
                  </p>
                )}
              </details>
              <details open>
                <summary className="cursor-pointer py-2 font-medium">
                  All files{" "}
                  <span className="text-neutral-400">{files.length}</span>
                </summary>
                {files.length ? (
                  <Tree key={String(!!query)} {...tree} paths={files} />
                ) : (
                  <p className="p-2 text-neutral-400">
                    {query ? "No matching files" : "No previewable files yet"}
                  </p>
                )}
              </details>
              {listing.data.limited && (
                <p className="py-3 text-xs text-neutral-400">
                  Showing a partial tree for this large workspace.
                </p>
              )}
            </>
          ) : (
            <p role="status" className="p-2 text-neutral-400">
              {listing?.error ?? "Loading files…"}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

export function WorkspacePanel({ edits }: { edits: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
        className="files-launch absolute right-4 top-2 z-10 flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 shadow-sm hover:bg-neutral-50"
      >
        <PanelRight size={15} />
        Files
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label="Workspace files"
        className="file-browser" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}
      >
        {open && (
          <Browser edits={edits} close={() => dialog.current?.close()} />
        )}
      </dialog>
    </>
  );
}
