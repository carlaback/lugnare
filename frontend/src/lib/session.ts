import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, meSchema, sessionSchema, setCsrfToken, type Session } from "./api";

export const sessionKey = ["session"] as const;
export const meKey = ["me"] as const;

/** Hämtar sessionen. null = inte inloggad. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async (): Promise<Session | null> => {
      try {
        const s = await api("GET", "/api/auth/session", sessionSchema);
        setCsrfToken(s.csrf_token);
        return s;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: true,
  });
}

export function useMe(enabled: boolean) {
  return useQuery({
    queryKey: meKey,
    queryFn: () => api("GET", "/api/me", meSchema),
    enabled,
    retry: false,
  });
}

export function useRefreshSession() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: sessionKey }), qc.invalidateQueries({ queryKey: meKey })]);
}
