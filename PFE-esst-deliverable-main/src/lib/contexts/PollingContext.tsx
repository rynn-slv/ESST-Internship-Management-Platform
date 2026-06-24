"use client";

import React, { createContext, useContext, useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";

type Domain =
  | "notifications"
  | "profile"
  | "users"
  | "topics"
  | "internships"
  | "registrations"
  | "applications"
  | "invitations";

type Timestamps = Partial<Record<Domain, string | null>>;
type ChangeCallback = () => void;

interface PollingContextValue {
  
  timestamps: Timestamps;
  
  subscribe: (domains: Domain | Domain[], callback: ChangeCallback) => () => void;
  
  refresh: () => void;
}

const PollingContext = createContext<PollingContextValue>({
  timestamps: {},
  subscribe: () => () => {},
  refresh: () => {},
});

export const usePolling = () => useContext(PollingContext);

export function usePollingRefresh(
  domains: Domain | Domain[],
  callback: ChangeCallback,
) {
  const { subscribe } = usePolling();

  useEffect(() => {
    const unsubscribe = subscribe(domains, callback);
    return unsubscribe;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

const POLL_INTERVAL_MS = 30_000; 

export function PollingProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const [timestamps, setTimestamps] = React.useState<Timestamps>({});

  const listenersRef = useRef<Map<Domain, Set<ChangeCallback>>>(new Map());
  
  const prevTimestampsRef = useRef<Timestamps>({});

  const subscribe = useCallback(
    (domains: Domain | Domain[], callback: ChangeCallback): (() => void) => {
      const domainList = Array.isArray(domains) ? domains : [domains];

      domainList.forEach((domain) => {
        if (!listenersRef.current.has(domain)) {
          listenersRef.current.set(domain, new Set());
        }
        listenersRef.current.get(domain)!.add(callback);
      });

      return () => {
        domainList.forEach((domain) => {
          listenersRef.current.get(domain)?.delete(callback);
        });
      };
    },
    [],
  );

  const doPoll = useCallback(async () => {
    if (status !== "authenticated") return;

    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;

    try {
      const res = await fetch("/api/poll", { cache: "no-store" });
      if (!res.ok) return;

      const { timestamps: newTs }: { timestamps: Timestamps } = await res.json();

      const changedDomains: Domain[] = [];
      const prev = prevTimestampsRef.current;

      (Object.keys(newTs) as Domain[]).forEach((domain) => {
        if (newTs[domain] && newTs[domain] !== prev[domain]) {
          changedDomains.push(domain);
        }
      });

      prevTimestampsRef.current = newTs;
      setTimestamps(newTs);

      changedDomains.forEach((domain) => {
        listenersRef.current.get(domain)?.forEach((cb) => {
          try {
            cb();
          } catch (e) {
            console.error(`[Polling] Callback error for domain "${domain}":`, e);
          }
        });
      });
    } catch {
      // Network errors are non-fatal — silently skip
    }
  }, [status]);

  const refresh = useCallback(() => {
    doPoll();
  }, [doPoll]);

  useEffect(() => {
    if (status !== "authenticated") return;

    doPoll();

    const interval = setInterval(doPoll, POLL_INTERVAL_MS);

    
    const onVisible = () => {
      if (document.visibilityState === "visible") doPoll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [status, doPoll, session?.user?.id]);

  return (
    <PollingContext.Provider value={{ timestamps, subscribe, refresh }}>
      {children}
    </PollingContext.Provider>
  );
}
