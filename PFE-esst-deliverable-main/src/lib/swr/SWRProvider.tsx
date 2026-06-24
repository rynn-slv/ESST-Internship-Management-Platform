"use client";

import React from "react";
import { SWRConfig } from "swr";

const CACHE_KEY = "esst-swr-cache-v1";

function makeCacheProvider(): Map<string, any> {
  
  if (typeof window === "undefined") return new Map();

  let map = new Map<string, any>();
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (raw) map = new Map(JSON.parse(raw));
  } catch {
    
    map = new Map();
  }

  
  
  const flush = () => {
    try {
      window.sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify(Array.from(map.entries())),
      );
    } catch {
      
      try {
        window.sessionStorage.removeItem(CACHE_KEY);
      } catch {
        /* ignore */
      }
    }
  };

  window.addEventListener("beforeunload", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });

  
  window.addEventListener("esst:logout", () => {
    try {
      window.sessionStorage.removeItem(CACHE_KEY);
    } catch {
      /* ignore */
    }
    map.clear();
  });

  return map;
}

export function SWRProvider({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        provider: makeCacheProvider,
        
        revalidateOnFocus: false,
        revalidateOnReconnect: true,

        dedupingInterval: 5_000,

        keepPreviousData: true,
        errorRetryCount: 2,

        refreshInterval: 0,
      }}
    >
      {children}
    </SWRConfig>
  );
}
