"use client";
import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Sidebar,useSidebar} from "@/components/ui/sidebar";
import {useSessions} from "@/lib/use-sessions";
import {useGithubEvents} from "@/lib/use-github-events";
import type {GithubEventItem} from "@/lib/api";
import {Avatar,useAccount} from "./account";
import {Search,SquarePen,LayoutDashboard,MessageSquare,GitBranch,Settings2,Cpu} from "lucide-react";
export function KairoSidebar(){
 const path=usePathname();
 const {user,open}=useAccount();
 const {setOpenMobile}=useSidebar();
 const {sessions}=useSessions();
 const events=useGithubEvents();
 const [query,filter]=useState("");
 const threads=sessions.flatMap(s=>s.conversations.map((c,i)=>({id:c.id,name:i===0?s.title:c.preview||s.title}))).filter(c=>c.name.toLowerCase().includes(query.toLowerCase()));
 const close=()=>setOpenMobile(false);
 return <Sidebar collapsible="offcanvas"><aside className="studio-rail">
 <Link href="/" className="rail-mark" onClick={close}><span className="orbit-logo"/>Kairo</Link>
 <Link href="/agent" onClick={close} className="rail-create"><SquarePen/>New chat</Link>
 <Link href="/dashboard" onClick={close} aria-current={path==="/dashboard"?"page":undefined}><LayoutDashboard/>Dashboard</Link>
 <button onClick={()=>{close();open("Models")}}><Cpu/>My models</button>
 <div className="thread-index">
 <label><Search/><input type="search" placeholder="Find a conversation" aria-label="Find a conversation" value={query} onChange={e=>filter(e.target.value)}/></label>
 <h2>Conversations</h2>
 {threads.length===0&&<small>{query?"No matches":"Your chats will appear here."}</small>}
 {threads.map(c=><Link key={c.id} title={c.name} onClick={close} href={"/agent/"+c.id} aria-current={path==="/agent/"+c.id?"page":undefined}><MessageSquare/><span>{c.name}</span></Link>)}
 {!query&&events.length>0&&<><h2>GitHub activity</h2>
 {events.slice(0,5).map(event=><Link key={event.id} onClick={close} title={eventTitle(event)} href={"/agent?task="+encodeURIComponent(taskFromEvent(event))}><GitBranch/><span>{eventTitle(event)}</span></Link>)}</>}
 </div>
 <button className="rail-person" aria-label="Account settings" onClick={()=>{close();open("Profile")}}><Avatar/><span>{user?.name||user?.username||"Account"}<small>Personal workspace</small></span><Settings2/></button>
 </aside></Sidebar>
}

function eventTitle(event: GithubEventItem): string {
  const kind = event.eventType === "issues" ? "Issue" : event.eventType === "push" ? "Push" : "PR";
  const action = event.action ? ` ${event.action}` : "";
  const where = event.number ? ` #${event.number}` : "";
  return `${kind}${action}${where} · ${event.title ?? event.repo ?? "GitHub"}`;
}

/** Prompt draft shown in the agent console for this activity item. */
export function taskFromEvent(event: GithubEventItem): string {
  const kind = event.eventType === "issues" ? "Issue" : event.eventType === "push" ? "Push" : "Pull request";
  const link =
    event.url ??
    (event.repo ? `https://github.com/${event.repo}${event.number ? `/issues/${event.number}` : ""}` : null);
  return `Work on GitHub ${kind}${event.number ? ` #${event.number}` : ""}${
    event.repo ? ` in ${event.repo}` : ""
  }${event.title ? ` — ${event.title}` : ""}${link ? `. Details: ${link}` : ""}. Read the surrounding code, fix it, and open a pull request.`;
}
