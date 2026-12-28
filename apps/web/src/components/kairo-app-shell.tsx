"use client";

import * as React from "react";
import {AccountProvider,Avatar,useAccount} from "./account";
import {usePathname} from "next/navigation";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { apiFetch, type PublicUser } from "@/lib/api";
import { KairoSidebar } from "@/components/kairo-sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<PublicUser | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    apiFetch<{ user: PublicUser }>("/auth/me")
      .then((r) => {
        if (!cancelled) setUser(r.user);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AccountProvider user={user}><SidebarProvider>
      <div className="workroom flex min-h-screen w-full bg-transparent text-neutral-950">
        <KairoSidebar/>
        {/* Ensure this column takes up all remaining space and is full width */}
        <div className="flex flex-1 flex-col min-w-0 w-full">
          <Toolbar/>
          {/* w-full and flex-1 ensure children fill the entire green area */}
          <main className="flex-1 flex flex-col w-full overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider></AccountProvider>
  );
}

function Toolbar(){const {open}=useAccount(); const path=usePathname();return <header className="workspace-bar"><SidebarTrigger/><span>Workspace</span><span>/</span><strong>{path.startsWith("/agent")?"Agent":"Dashboard"}</strong><button onClick={()=>open("Profile")} aria-label="Open profile"><Avatar/></button></header>}
