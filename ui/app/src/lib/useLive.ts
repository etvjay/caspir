// Live reads, polled. One small hook per read so a failed read shows
// Unverified (never OK) and names what did not answer. Polls every
// 30 s while the tab is visible; a tab that becomes visible re-reads
// if the last read is over 30 s old. (Design system motion.md,
// "Live reads".)
import { useCallback, useEffect, useRef, useState } from "react";

export interface Live<T> {
  value: T | null;
  error: string | null;
  updatedAt: number | null;
  refresh: () => void;
}

const POLL_MS = 30_000;

export function useLive<T>(fn: () => Promise<T>, deps: unknown[] = []): Live<T> {
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const refresh = useCallback(() => {
    fnRef
      .current()
      .then((v) => {
        setValue(v);
        setError(null);
        setUpdatedAt(Date.now());
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message.split("\n")[0] : "Read failed");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    refresh();
    const id = window.setInterval(() => {
      if (!document.hidden) refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (!document.hidden && (!updatedAt || Date.now() - updatedAt > POLL_MS)) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh]);

  return { value, error, updatedAt, refresh };
}
