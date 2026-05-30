"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearApiKey,
  getKeyMeta,
  loadApiKey,
  saveApiKey,
  type KeyMeta,
} from "./key-crypto";

export type ValidationState =
  | { status: "idle" }
  | { status: "validating" }
  | { status: "valid" }
  | { status: "invalid"; error: string };

export function useApiKey() {
  const [meta, setMeta] = useState<KeyMeta | null>(null);
  const [serverKeyAvailable, setServerKeyAvailable] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Defer reads so state updates happen after the effect body returns
    // (browser-only localStorage read + a server config probe).
    const init = async () => {
      const stored = getKeyMeta();
      if (cancelled) return;
      setMeta(stored);
      setHydrated(true);
      try {
        // Does the server have a fallback key (owner's local/dev env)?
        const res = await fetch("/api/config");
        const data = await res.json();
        if (!cancelled) setServerKeyAvailable(!!data?.serverKeyAvailable);
      } catch {
        if (!cancelled) setServerKeyAvailable(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(async (plain: string) => {
    const m = await saveApiKey(plain);
    setMeta(m);
    return m;
  }, []);

  const clear = useCallback(async () => {
    await clearApiKey();
    setMeta(null);
  }, []);

  /** Decrypt the key on demand — kept out of long-lived React state. */
  const getApiKey = useCallback(() => loadApiKey(), []);

  /** Round-trips the key to Anthropic's /v1/models endpoint (no token cost). */
  const validate = useCallback(async (plain: string): Promise<ValidationState> => {
    try {
      const res = await fetch("/api/validate-key", {
        method: "POST",
        headers: { "x-anthropic-key": plain.trim() },
      });
      const data = (await res.json()) as { valid?: boolean; error?: string };
      if (data.valid) return { status: "valid" };
      return { status: "invalid", error: data.error || "Key was rejected." };
    } catch (e) {
      return { status: "invalid", error: (e as Error).message };
    }
  }, []);

  return {
    meta,
    hasKey: !!meta,
    canRun: !!meta || serverKeyAvailable,
    serverKeyAvailable,
    hydrated,
    save,
    clear,
    getApiKey,
    validate,
  };
}
