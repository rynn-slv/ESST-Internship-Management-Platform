"use client";

import { useEffect, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";

const TIMEOUT_MS = 5 * 60 * 1000;

export default function SessionTimeout() {
  const { status } = useSession();

  const handleLogout = useCallback(
    async (reason: "idle" | "expired") => {

      
      const target = `/?logout=${reason === "idle" ? "idle" : "expired"}`;

      

      
      window.dispatchEvent(new Event("esst:logout"));

      await signOut({ redirect: false });

      

      window.location.replace(target);
    },
    [],
  );

  useEffect(() => {
    if (status !== "authenticated") return;

    let timeoutId: NodeJS.Timeout;

    const resetTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => handleLogout("idle"), TIMEOUT_MS);
    };

    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart", "click"];
    resetTimer();
    events.forEach((event) => window.addEventListener(event, resetTimer));

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [status, handleLogout]);

  

  useEffect(() => {
    if (status !== "authenticated") return;
    if (typeof window === "undefined") return;

    const originalFetch = window.fetch;
    let redirecting = false;

    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const response = await originalFetch(...args);

      

      const input = args[0];
      let url = "";
      if (typeof input === "string") {
        url = input;
      } else if (input instanceof URL) {
        url = input.href;
      } else if (input && typeof (input as Request).url === "string") {
        url = (input as Request).url;
      }
      const isOurApi = url.includes("/api/") && !url.includes("/api/auth");

      if (response.status === 401 && isOurApi && !redirecting) {
        redirecting = true;
        handleLogout("expired");
      }
      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, [status, handleLogout]);

  return null;
}
