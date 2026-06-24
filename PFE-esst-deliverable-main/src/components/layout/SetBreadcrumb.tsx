"use client";

import { useEffect } from "react";
import { useBreadcrumbs } from "@/lib/contexts/BreadcrumbContext";

export default function SetBreadcrumb({
  segment,
  label,
}: {
  segment: string;
  label: string;
}) {
  const { setLabel } = useBreadcrumbs();

  useEffect(() => {
    if (segment && label) setLabel(segment.toLowerCase(), label);
  }, [segment, label, setLabel]);

  return null;
}
