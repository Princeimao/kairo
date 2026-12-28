"use client";

import { useEffect } from "react";
import { auth } from "@/lib/api";

// Mount and focus often coincide with authenticated data requests. Rotating
// then invalidates those requests. Normal API calls already slide the TTL.
export function SessionRefresh() {
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) void auth.refresh().catch(() => undefined);
    }, 6 * 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
