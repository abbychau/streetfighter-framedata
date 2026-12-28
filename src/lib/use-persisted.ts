"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "persisted-change";

/** 記錄在 localStorage 的文字；切換角色後仍會保留。null = 未設定 */
export function usePersisted(key: string): [string | null, (v: string) => void] {
  const value = useSyncExternalStore(
    useCallback((cb: () => void) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    }, []),
    () => localStorage.getItem(key),
    () => null,
  );
  const set = useCallback(
    (v: string) => {
      localStorage.setItem(key, v);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}

export function usePersistedFlag(key: string, fallback = false): [boolean, (v: boolean) => void] {
  const [value, set] = usePersisted(key);
  return [value === null ? fallback : value === "1", useCallback((v: boolean) => set(v ? "1" : "0"), [set])];
}
