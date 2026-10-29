"use client";

import { useEffect, useState } from "react";
import type { AccountSession } from "@/lib/panel-path";

export function useAccountSession(): AccountSession | null | undefined {
  const [session, setSession] = useState<AccountSession | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { credentials: "same-origin" })
      .then((response) => response.json() as Promise<{ session?: AccountSession | null }>)
      .then((payload) => {
        if (active) setSession(payload.session ?? null);
      })
      .catch(() => {
        if (active) setSession(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return session;
}
