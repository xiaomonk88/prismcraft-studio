"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** Current year, read on the client only (avoids a prerender-time `new Date()`). */
export function CopyrightYear() {
  const year = useSyncExternalStore(
    noopSubscribe,
    () => new Date().getFullYear(),
    () => null
  );
  return <>{year}</>;
}
