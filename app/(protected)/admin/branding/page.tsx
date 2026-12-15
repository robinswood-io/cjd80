'use client';

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { useBranding } from '@/contexts/BrandingContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { api, type ApiResponse } from '@/lib/api/client';
import { BrandingFormTabs } from './_components/BrandingFormTabs';
import {
  createDefaultConfig,
  isDefaultBranding,
  isRecord,
  mergeConfig,
  type BrandingApiData,
  type EditableBrandingConfig,
} from './_components/branding-config-utils';

export const dynamic = 'force-dynamic';

export default function AdminBrandingPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { branding, reloadBranding } = useBranding();
  const [config, setConfig] = useState<EditableBrandingConfig>(createDefaultConfig());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDefault, setIsDefault] = useState(true);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  // Tous les utilisateurs connectés ont accès au branding
  const hasAccess = user !== null;

  const badgeLabel = useMemo(() => (isDefault ? 'Par défaut' : 'Personnalisé'), [isDefault]);

  const fetchBranding = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.get<ApiResponse<BrandingApiData>>('/api/admin/branding');
      const rawConfig = response.data?.config;
      const parsed: unknown = rawConfig ? JSON.parse(rawConfig) : null;
      const merged = mergeConfig(parsed);
      setConfig(merged);
      setIsDefault(response.data?.isDefault ?? isDefaultBranding(merged));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible de charger la configuration';
      toast({
        title: 'Erreur',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    queueMicrotask(() => {
      if (!hasAccess) {
        setIsLoading(false);
        return;
      }
      void fetchBranding();
    });
  }, [fetchBranding, hasAccess]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await api.put<ApiResponse<BrandingApiData>>('/api/admin/branding', {
        config: JSON.stringify(config),
      });
      if (response.success) {
        // Recharger le branding pour appliquer les nouvelles couleurs
        await reloadBranding();
        toast({
          title: 'Branding sauvegardé avec succès',
          description: 'Les modifications ont été enregistrées et appliquées.',
        });
        setIsDefault(isDefaultBranding(config));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible de sauvegarder';
      toast({
        title: 'Erreur',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      await api.delete<ApiResponse<BrandingApiData>>('/api/admin/branding');
      const defaults = createDefaultConfig();
      setConfig(defaults);
      setIsDefault(true);
      // Recharger le branding pour appliquer les couleurs par défaut
      await reloadBranding();
      toast({
        title: 'Configuration réinitialisée aux valeurs par défaut',
        description: 'Les couleurs par défaut ont été appliquées.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible de réinitialiser';
      toast({
        title: 'Erreur',
        description: message,
        variant: 'destructive',
      });
    }
  };

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Valider le type
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: 'Type de fichier non valide',
        description: 'Formats acceptés: PNG, JPG, SVG, WebP',
        variant: 'destructive',
      });
      return;
    }

    // Valider la taille (max 5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({
        title: 'Fichier trop volumineux',
        description: 'Taille maximale: 5MB',
        variant: 'destructive',
      });
      return;
    }

    setLogoFile(file);

    // Créer preview
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = async () => {
    if (!logoFile) return;

    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('logo', logoFile);

      const response = await fetch('/api/admin/branding/logo', {
        method: 'POST',
        body: formData,
        headers: {
          // API client ajoute automatiquement auth headers
        },
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error("Échec de l'upload");
      }

      const result: unknown = await response.json();

      if (isRecord(result) && result['success'] === true) {
        const data = isRecord(result['data']) ? result['data'] : undefined;
        const filename = typeof data?.['filename'] === 'string' ? data['filename'] : logoFile.name;
        toast({
          title: 'Logo uploadé avec succès',
          description: `Le logo a été enregistré: ${filename}`,
        });

        // Recharger le branding
        await reloadBranding();

        // Réinitialiser le formulaire
        setLogoFile(null);
        setLogoPreview(null);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible d\'uploader le logo';
      toast({
        title: 'Erreur',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsUploadingLogo(false);
    }
  };

  if (!hasAccess && !isLoading) {
    return (
      <div className="container py-8">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Accès refusé</CardTitle>
            <CardDescription>
              Cette page est réservée aux administrateurs. Veuillez vous connecter.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild data-testid="button-back-admin">
              <Link href="/admin">Retour à l'administration</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Personnalisation Branding</h1>
          <p className="text-muted-foreground">
            Personnalisation de l'application et de l'organisation.
          </p>
        </div>
        <Badge data-testid="badge-branding-status">{badgeLabel}</Badge>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-branding">
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          Enregistrer
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" data-testid="button-reset-branding">
              <RotateCcw className="h-4 w-4 mr-2" />
              Réinitialiser
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmer la réinitialisation</AlertDialogTitle>
              <AlertDialogDescription>
                Toutes les personnalisations seront supprimées.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction
                data-testid="button-confirm-reset-branding"
                onClick={() => void handleReset()}
              >
                Confirmer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <BrandingFormTabs
        config={config}
        setConfig={setConfig}
        currentLogo={branding.assets?.logo}
        logoFile={logoFile}
        logoPreview={logoPreview}
        isUploadingLogo={isUploadingLogo}
        onLogoFileChange={handleLogoFileChange}
        onLogoUpload={handleLogoUpload}
      />
    </div>
  );
}
