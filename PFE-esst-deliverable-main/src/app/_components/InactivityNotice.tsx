"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n/LanguageContext";

export default function InactivityNotice() {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    const reason =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("logout")
        : null;
    if (reason !== "idle" && reason !== "expired") return;

    
    const resolve = (key: string, fallback: string) => {
      const val = tRef.current(key as any);
      return !val || val === key ? fallback : val;
    };

    const message =
      reason === "idle"
        ? resolve(
          "auth.idleLogout",
          "You were signed out after 5 minutes of inactivity. Please sign in again.",
        )
        : resolve(
          "errors.sessionExpired",
          "Your session has expired. Please sign in again to continue.",
        );

    const TOAST_ID = "inactivity-logout";
    toast.warning(message, { duration: 8000, dismissible: true, id: TOAST_ID });

    const url = new URL(window.location.href);
    url.searchParams.delete("logout");
    window.history.replaceState({}, "", url.pathname + url.search);

    const dismiss = () => {
      toast.dismiss(TOAST_ID);
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("keydown", dismiss, true);
    };

    
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", dismiss, true);
      window.addEventListener("keydown", dismiss, true);
    }, 50);

    return () => {
      clearTimeout(timer);
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
