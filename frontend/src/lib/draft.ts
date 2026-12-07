/**
 * Påbörjade formulär sparas krypterade på servern (D-030), inte i webbläsaren.
 * useDraft läser utkastet en gång och sparar ändringar med en kort fördröjning.
 */
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { api } from "./api";
import { draftSchema } from "./schemas";
import { z } from "zod";

export function useDraft<T extends Record<string, unknown>>(key: string, enabled = true) {
  const query = useQuery({
    queryKey: ["draft", key],
    queryFn: async () => ((await api("GET", `/api/drafts/${key}`, draftSchema)).data as T | null) ?? null,
    enabled,
    staleTime: Infinity,
    retry: false,
  });

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const save = useCallback(
    (data: T) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void api("PUT", `/api/drafts/${key}`, z.undefined(), { data }).catch(() => undefined);
      }, 400);
    },
    [key],
  );

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    void api("DELETE", `/api/drafts/${key}`, z.undefined()).catch(() => undefined);
  }, [key]);

  return { draft: query.data, loaded: !query.isPending || !enabled, save, clear };
}
