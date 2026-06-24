"use client";

import { useEffect, useRef } from "react";
import useSWR, { SWRConfiguration } from "swr";
import { usePolling } from "@/lib/contexts/PollingContext";

type Domain =
  | "notifications"
  | "profile"
  | "users"
  | "topics"
  | "internships"
  | "registrations"
  | "applications"
  | "invitations";

async function defaultFetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const err = new Error(`Request failed: ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export interface UseApiOptions<T> extends SWRConfiguration<T> {

  domains?: Domain | Domain[];
  
  enabled?: boolean;
}

export function useApi<T = unknown>(
  key: string | null,
  options: UseApiOptions<T> = {},
) {
  const { domains, enabled = true, ...swrOptions } = options;
  const activeKey = enabled ? key : null;

  const swr = useSWR<T>(activeKey, defaultFetcher, swrOptions);

  
  const mutateRef = useRef(swr.mutate);
  mutateRef.current = swr.mutate;

  const { subscribe } = usePolling();
  const domainList = domains
    ? Array.isArray(domains)
      ? domains
      : [domains]
    : [];
  const domainKey = domainList.join(",");

  useEffect(() => {
    if (!domainKey) return;
    const unsubscribe = subscribe(domainKey.split(",") as Domain[], () => {
      mutateRef.current();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domainKey]);

  return {
    data: swr.data,
    error: swr.error as (Error & { status?: number }) | undefined,
    
    isLoading: swr.isLoading,
    
    isValidating: swr.isValidating,
    
    refresh: swr.mutate,
    mutate: swr.mutate,
  };
}
