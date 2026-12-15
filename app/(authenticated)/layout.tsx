'use client';

import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Layout pour les pages authentifiées
 * Vérifie l'authentification avant d'afficher le contenu
 * Redirige vers /login si non connecté
 */
export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const devLoginEnabled = useMemo(
    () => process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === 'true',
    []
  );
  const [devUser, setDevUser] = useState<{ role: string } | null>(null);
  const [devAuthReady, setDevAuthReady] = useState(!devLoginEnabled);

  useEffect(() => {
    if (!devLoginEnabled) {
      return;
    }

    if (typeof window === 'undefined') {
      return;
    }

    const stored = window.localStorage.getItem('admin-user');
    let nextDevUser: { role: string } | null = null;
    if (stored) {
      try {
        const parsed: unknown = JSON.parse(stored);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && 'role' in parsed) {
          const roleVal: unknown = parsed.role;
          if (typeof roleVal === 'string') {
            nextDevUser = { role: roleVal };
          }
        }
      } catch {
        nextDevUser = null;
      }
    }

    queueMicrotask(() => {
      setDevUser(nextDevUser);
      setDevAuthReady(true);
    });
  }, [devLoginEnabled]);

  useEffect(() => {
    if (!isLoading && devAuthReady && !user && !devUser) {
      router.push('/login');
    }
  }, [user, isLoading, router, devAuthReady, devUser]);

  if (isLoading && !devUser) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!user && devAuthReady && !devUser) {
    return null;
  }

  return <>{children}</>;
}
