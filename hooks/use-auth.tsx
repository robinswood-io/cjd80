import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import type { User as SelectUser } from "@/shared/schema";
import { getQueryFn, apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthMode = 'local' | 'oauth';

function isAuthUserPayload(value: unknown): value is SelectUser {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'email' in value &&
    typeof value.email === 'string' &&
    'role' in value &&
    typeof value.role === 'string'
  );
}

function parseMessagePayload(value: unknown): { message: string } {
  if (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'message' in value &&
    typeof value.message === 'string'
  ) {
    return { message: value.message };
  }
  return { message: '' };
}

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  authMode: AuthMode;
  loginMutation: UseMutationResult<SelectUser, Error, { email: string; password: string }>;
  logoutMutation: UseMutationResult<void, Error, void>;
  forgotPasswordMutation: UseMutationResult<{ message: string }, Error, { email: string }>;
  resetPasswordMutation: UseMutationResult<{ message: string }, Error, { token: string; password: string }>;
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const authMode: AuthMode = 'local'; // Toujours en mode local
  const devLoginEnabled = process.env['NEXT_PUBLIC_ENABLE_DEV_LOGIN'] === 'true';
  const [skipAuthUserQuery, setSkipAuthUserQuery] = useState(false);

  useEffect(() => {
    if (!devLoginEnabled || typeof window === 'undefined') {
      return;
    }

    const hasAdminUser = Boolean(window.localStorage.getItem('admin-user'));
    queueMicrotask(() => {
      setSkipAuthUserQuery(hasAdminUser);
    });
  }, [devLoginEnabled]);

  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | null | undefined>({
    queryKey: ["/api/auth/user"],
    queryFn: getQueryFn<SelectUser | null>({ on401: "returnNull" }),
    enabled: !skipAuthUserQuery,
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }): Promise<SelectUser> => {
      // Mode local : envoyer les credentials
      const response = await apiRequest("POST", "/api/auth/login", credentials);
      const payload: unknown = await response.json();
      if (!isAuthUserPayload(payload)) {
        throw new Error("Réponse utilisateur invalide");
      }
      return payload;
    },
    onSuccess: (loggedInUser) => {
      if (loggedInUser) {
        queryClient.setQueryData(["/api/auth/user"], loggedInUser);
        void queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        toast({
          title: "Connexion réussie",
          description: "Bienvenue !",
        });

        // Redirection vers le dashboard admin ou l'accueil
        const isAdmin = loggedInUser.role === 'super_admin' || loggedInUser.role.includes('admin') || loggedInUser.role.includes('manager');
        window.location.href = isAdmin ? '/admin' : '/';
      }
    },
    onError: (err: Error) => {
      toast({
        title: "Erreur de connexion",
        description: err.message || "Identifiants invalides",
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
      void queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Déconnexion",
        description: "Vous avez été déconnecté avec succès",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Erreur de déconnexion",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: async ({ email }: { email: string }): Promise<{ message: string }> => {
      const response = await apiRequest("POST", "/api/auth/forgot-password", { email });
      const payload: unknown = await response.json();
      return parseMessagePayload(payload);
    },
    onSuccess: () => {
      toast({
        title: "Email envoyé",
        description: "Si votre email est enregistré, vous recevrez un lien de réinitialisation.",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Erreur",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ token, password }: { token: string; password: string }): Promise<{ message: string }> => {
      const response = await apiRequest("POST", "/api/auth/reset-password", { token, password });
      const payload: unknown = await response.json();
      return parseMessagePayload(payload);
    },
    onSuccess: () => {
      toast({
        title: "Mot de passe réinitialisé",
        description: "Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Erreur",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        authMode,
        loginMutation,
        logoutMutation,
        forgotPasswordMutation,
        resetPasswordMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
