import { createContext, useContext, useEffect, ReactNode, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

interface FeatureConfig {
  featureKey: string;
  enabled: boolean;
}

interface FeatureConfigContextType {
  features: Record<string, boolean>;
  isLoading: boolean;
  isFeatureEnabled: (featureKey: string) => boolean;
  updateFeature: (featureKey: string, enabled: boolean) => Promise<void>;
  isUpdating: boolean;
}

const FeatureConfigContext = createContext<FeatureConfigContextType | undefined>(undefined);

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isFeatureConfig(value: unknown): value is FeatureConfig {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "featureKey" in value &&
    typeof value.featureKey === "string" &&
    "enabled" in value &&
    typeof value.enabled === "boolean"
  );
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    !Array.isArray(payload) &&
    "error" in payload &&
    typeof payload.error === "string" &&
    payload.error.length > 0
  ) {
    return payload.error;
  }
  return fallback;
}

export function FeatureConfigProvider({ children }: { children: ReactNode }) {
  useAuth(); // Ensure auth context is loaded
  const queryClient = useQueryClient();

  // Charger la configuration des fonctionnalités (endpoint public)
  const { data: featuresData, isLoading, error: featuresError } = useQuery<{ success: boolean; data: FeatureConfig[] }>({
    queryKey: ["/api/features"],
    queryFn: async () => {
      const res = await fetch("/api/features");
      if (!res.ok) {
        const errorData: unknown = await res.json().catch(() => ({}));
        throw new Error(extractErrorMessage(errorData, 'Failed to fetch feature config'));
      }
      const payload: unknown = await res.json();
      if (
        typeof payload === "object" &&
        payload !== null &&
        !Array.isArray(payload) &&
        "success" in payload &&
        typeof payload.success === "boolean" &&
        "data" in payload &&
        isUnknownArray(payload.data)
      ) {
        return {
          success: payload.success,
          data: payload.data.filter(isFeatureConfig),
        };
      }
      throw new Error('Invalid feature config response');
    },
    enabled: true, // Toujours charger pour tous les utilisateurs
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
    retry: 2, // Retry 2 times on failure
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000), // Exponential backoff
  });

  useEffect(() => {
    if (featuresError) {
      // En cas d'erreur, garder les valeurs par défaut (toutes activées)
      // Cela permet à l'application de continuer à fonctionner même si l'API échoue
      console.warn('Failed to load feature config, using defaults:', featuresError);
    }
  }, [featuresError]);

  const features = useMemo<Record<string, boolean>>(() => {
    if (featuresData?.success && featuresData.data) {
      const featuresMap: Record<string, boolean> = {};
      featuresData.data.forEach(f => {
        featuresMap[f.featureKey] = f.enabled;
      });
      return featuresMap;
    }
    return {
      ideas: true,
      events: true,
      loan: true,
    };
  }, [featuresData]);

  // Mutation pour mettre à jour une fonctionnalité (endpoint protégé)
  const updateMutation = useMutation({
    mutationFn: async ({ featureKey, enabled }: { featureKey: string; enabled: boolean }) => {
      const res = await fetch(`/api/features/${featureKey}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
        credentials: 'include',
      });
      if (!res.ok) {
        const error: unknown = await res.json().catch(() => ({ error: 'Failed to update feature' }));
        throw new Error(extractErrorMessage(error, 'Failed to update feature'));
      }
      const result: unknown = await res.json();
      return result;
    },
    onSuccess: () => {
      // Invalider et refetch la config
      void queryClient.invalidateQueries({ queryKey: ["/api/features"] });
    },
  });

  const isFeatureEnabled = useCallback((featureKey: string): boolean => {
    return features[featureKey] ?? true; // Par défaut activé si non défini
  }, [features]);

  const updateFeature = useCallback(async (featureKey: string, enabled: boolean): Promise<void> => {
    await updateMutation.mutateAsync({ featureKey, enabled });
  }, [updateMutation]);

  const contextValue = useMemo(() => ({
    features,
    isLoading,
    isFeatureEnabled,
    updateFeature,
    isUpdating: updateMutation.isPending,
  }), [features, isLoading, isFeatureEnabled, updateFeature, updateMutation.isPending]);

  return (
    <FeatureConfigContext.Provider value={contextValue}>
      {children}
    </FeatureConfigContext.Provider>
  );
}

export function useFeatureConfig() {
  const context = useContext(FeatureConfigContext);
  if (context === undefined) {
    throw new Error("useFeatureConfig must be used within a FeatureConfigProvider");
  }
  return context;
}

