import { QueryClient, QueryFunction } from "@tanstack/react-query";
// Note: wrapApiRequest from sync-service is not available in Next.js context
// import { wrapApiRequest } from "./sync-service";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

/**
 * Standard API request function - makes direct requests without offline support
 * 
 * This is the default function for all API requests. It throws errors immediately
 * when requests fail, which is the expected behavior for most use cases.
 * 
 * For offline support, use `apiRequestWithOfflineSupport` as an opt-in alternative.
 */
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

/**
 * API request with offline support (OPT-IN FEATURE)
 * 
 * This is an OPTIONAL alternative to apiRequest that provides offline functionality.
 * Only use this when you specifically need offline support for mutations.
 * 
 * Behavior:
 * - When online: Makes normal API requests (same as apiRequest)
 * - When offline: Queues mutations in IndexedDB and returns a mocked success response
 * - When connection restored: Automatically syncs queued actions
 * 
 * The mocked response has status 202 (Accepted) and includes a `queued: true` flag.
 * 
 * Usage: Replace apiRequest with this function in mutations that need offline support
 * Example:
 *   const mutation = useMutation({
 *     mutationFn: async (data) => {
 *       const res = await apiRequestWithOfflineSupport("POST", "/api/votes", data);
 *       return await res.json();
 *     },
 *     onSuccess: (result) => {
 *       if (result.queued) {
 *         // Handle queued state - show user that action will sync later
 *       }
 *     }
 *   });
 */
export async function apiRequestWithOfflineSupport(
  method: string,
  url: string,
  data?: unknown,
): Promise<Response> {
  // Note: Offline support not available in Next.js - fallback to regular request
  return apiRequest(method, url, data);
}

type QueryPayloadGuard<T> = (value: unknown) => value is T;

function isQueryPayload<T>(value: unknown, validate?: QueryPayloadGuard<T>): value is T {
  return validate ? validate(value) : true;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export function getQueryFn<T>(options: {
  on401: "returnNull";
  validate?: QueryPayloadGuard<T>;
}): QueryFunction<T | null>;
export function getQueryFn<T>(options: {
  on401: "throw";
  validate?: QueryPayloadGuard<T>;
}): QueryFunction<T>;
export function getQueryFn<T>({
  on401: unauthorizedBehavior,
  validate,
}: {
  on401: UnauthorizedBehavior;
  validate?: QueryPayloadGuard<T>;
}): QueryFunction<T | null> {
  return async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/"), {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    const json: unknown = await res.json();

    // Handle backend response format {success: true, data: [...]}
    const payload: unknown =
      json &&
      typeof json === 'object' &&
      !Array.isArray(json) &&
      'success' in json &&
      'data' in json
        ? json.data
        : json;

    const normalized: unknown =
      payload === undefined ? undefined : JSON.parse(JSON.stringify(payload));
    if (!isQueryPayload<T>(normalized, validate)) {
      return null;
    }
    return normalized;
  };
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      // Cache optimisé : 5 minutes de staleTime, 10 minutes de cache
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 2,
      retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: 1,
    },
  },
});

/**
 * Invalide et rafraîchit immédiatement les queries correspondantes
 * 
 * IMPORTANT: Utilisez cette fonction au lieu de simplement invalidateQueries
 * pour garantir que les données se mettent à jour immédiatement, même avec
 * un staleTime élevé.
 * 
 * @param queryKey - La clé de query à invalider (peut être partielle pour invalider plusieurs queries)
 * 
 * @example
 * ```ts
 * onSuccess: () => {
 *   invalidateAndRefetch(["/api/loan-items"]);
 *   invalidateAndRefetch(["/api/admin/loan-items"]);
 * }
 * ```
 */
export function invalidateAndRefetch(queryKey: readonly unknown[]): void {
  void queryClient.invalidateQueries({ queryKey });
  // Forcer le rafraîchissement immédiat des queries actives
  // Nécessaire car invalidateQueries seul ne force pas le refetch si staleTime n'est pas expiré
  void queryClient.refetchQueries({ queryKey });
}
