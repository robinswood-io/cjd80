'use client';

import { useState, useEffect, type ChangeEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { useBranding } from '@/contexts/BrandingContext';
import { useQuery } from '@tanstack/react-query';
import { api, queryKeys, type ApiResponse } from '@/lib/api/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AdministratorsTab } from './_components/administrators-tab';
import { SettingsBrandingTab } from './_components/SettingsBrandingTab';
import { SettingsEmailTab } from './_components/SettingsEmailTab';
import { SettingsFederationNotificationsTabs } from './_components/SettingsFederationNotificationsTabs';
import { SettingsGeneralModulesTabs } from './_components/SettingsGeneralModulesTabs';
import {
  createDefaultModules,
  mergeModules,
  pickBoolean,
  pickNumber,
  pickString,
  type BrandingColorsState,
  type EmailConfigState,
  type FederationSettingsPayload,
  type FederationSettingsState,
  type GeneralSettingsState,
  type ModulesConfig,
  type NotificationSettingsState,
} from './_components/settings-types';
import {
  Loader2,
  Palette,
  Settings as SettingsIcon,
  Bell,
  Users,
  Shield,
  Mail,
  Wrench,
} from 'lucide-react';

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { branding, reloadBranding } = useBranding();
  const [activeTab, setActiveTab] = useState(searchParams?.get('tab') || 'general');
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Email SMTP state
  const [emailConfig, setEmailConfig] = useState<EmailConfigState>({
    host: '',
    port: 465,
    secure: true,
    username: '',
    password: '',
    fromEmail: '',
    fromName: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [emailTestResult, setEmailTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Query - Configuration email
  const { data: emailConfigData } = useQuery({
    queryKey: ['email-config'],
    queryFn: () => api.get<{ success: boolean; data: Record<string, unknown> | null }>('/api/admin/email-config'),
    staleTime: 60_000,
  });

  useEffect(() => {
    const cfg = emailConfigData?.data;
    if (cfg) {
      queueMicrotask(() => {
        setEmailConfig(prev => ({
          ...prev,
          host: pickString(cfg, 'host'),
          port: pickNumber(cfg, 'port', 465),
          secure: pickBoolean(cfg, 'secure', true),
          username: pickString(cfg, 'username'),
          fromEmail: pickString(cfg, 'fromEmail'),
          fromName: pickString(cfg, 'fromName'),
          password: '', // Jamais retourné par l'API
        }));
      });
    }
  }, [emailConfigData]);

  // Query - Utilisateur actuel pour vérifier le rôle
  const { data: currentUser } = useQuery({
    queryKey: queryKeys.auth.user(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ email: string; role: string }>>('/api/auth/user');
      return response.data;
    },
  });

  const canManageAdmins = currentUser?.role === 'super_admin';

  const { data: federationSettingsResponse } = useQuery<ApiResponse<FederationSettingsPayload>>({
    queryKey: ['federation-settings'],
    queryFn: () => api.get('/api/admin/federation/settings'),
    staleTime: 60_000,
  });

  // Modules state — initialisé avec les defaults pour éviter le spinner infini
  const [modules, setModules] = useState<ModulesConfig | null>(() => createDefaultModules());

  // General settings
  const [generalSettings, setGeneralSettings] = useState<GeneralSettingsState>({
    appName: '',
    organizationName: '',
    email: '',
    timezone: 'Europe/Paris',
    language: 'fr',
    itemsPerPage: '20',
  });

  // Branding colors
  const [brandingColors, setBrandingColors] = useState<BrandingColorsState>({
    primary: '',
    primaryDark: '',
    primaryLight: '',
    secondary: '',
    accent: '',
    success: '',
    successDark: '',
    successLight: '',
    warning: '',
    warningDark: '',
    error: '',
    errorDark: '',
    info: '',
    infoDark: '',
  });

  // Notification settings
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettingsState>({
    enableEmailNotifications: true,
    enablePushNotifications: true,
    notifyOnNewIdea: true,
    notifyOnNewEvent: true,
    notifyOnEventUpdate: true,
    notifyOnNewInscription: true,
    notifyOnLoanRequest: true,
  });

  // Federation settings
  const [federationSettings, setFederationSettings] = useState<FederationSettingsState>({
    canConfigureAutoShare: false,
    autoShareEventsToParent: false,
    relationLabel: '',
  });
  const [isSavingFederation, setIsSavingFederation] = useState(false);

  // Logo upload
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  useEffect(() => {
    const data = federationSettingsResponse?.data;
    if (!data) return;
    queueMicrotask(() => {
      setFederationSettings({
        canConfigureAutoShare: data.canConfigureAutoShare,
        autoShareEventsToParent: data.autoShareEventsToParent,
        relationLabel: data.relation?.parentName && data.relation?.childName
          ? `${data.relation.childName} → ${data.relation.parentName}`
          : '',
      });
    });
  }, [federationSettingsResponse]);

  useEffect(() => {
    if (branding) {
      queueMicrotask(() => {
        setModules(mergeModules(branding.modules));
        setGeneralSettings({
          appName: branding.app?.name || '',
          organizationName: branding.organization?.name || '',
          email: branding.organization?.email || '',
          timezone: 'Europe/Paris',
          language: 'fr',
          itemsPerPage: '20',
        });
        setBrandingColors({
          primary: branding.colors?.primary || '',
          primaryDark: branding.colors?.primaryDark || '',
          primaryLight: branding.colors?.primaryLight || '',
          secondary: branding.colors?.secondary || '',
          accent: branding.colors?.accent || '',
          success: branding.colors?.success || '',
          successDark: branding.colors?.successDark || '',
          successLight: branding.colors?.successLight || '',
          warning: branding.colors?.warning || '',
          warningDark: branding.colors?.warningDark || '',
          error: branding.colors?.error || '',
          errorDark: branding.colors?.errorDark || '',
          info: branding.colors?.info || '',
          infoDark: branding.colors?.infoDark || '',
        });

        const logoUrl =
          branding.app && 'logoUrl' in branding.app && typeof branding.app.logoUrl === 'string'
            ? branding.app.logoUrl
            : undefined;
        if (logoUrl) {
          setLogoPreview(logoUrl);
        }
      });
    }
  }, [branding]);

  const handleToggleModule = (moduleKey: keyof ModulesConfig) => {
    if (!modules) return;
    setModules({
      ...modules,
      [moduleKey]: {
        ...modules[moduleKey],
        enabled: !modules[moduleKey].enabled,
      },
    });
  };

  const handleSaveEmail = async () => {
    setIsSavingEmail(true);
    setEmailTestResult(null);
    try {
      const payload: Record<string, unknown> = {
        host: emailConfig.host,
        port: emailConfig.port,
        secure: emailConfig.secure,
        username: emailConfig.username,
        fromEmail: emailConfig.fromEmail,
        fromName: emailConfig.fromName,
      };
      if (emailConfig.password) payload['password'] = emailConfig.password;
      await api.put<{ success: boolean }>('/api/admin/email-config', payload);
      toast({ title: 'Configuration email enregistrée', description: 'Serveur SMTP mis à jour' });
      setEmailConfig(prev => ({ ...prev, password: '' }));
    } catch {
      toast({ title: 'Erreur', description: 'Impossible d\'enregistrer la configuration SMTP', variant: 'destructive' });
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleTestEmail = async () => {
    setIsTestingEmail(true);
    setEmailTestResult(null);
    try {
      const result = await api.get<{ success: boolean; message?: string }>('/api/admin/test-email');
      if (result.success) {
        setEmailTestResult({ ok: true, message: 'Connexion SMTP réussie ✅' });
      } else {
        setEmailTestResult({ ok: false, message: result.message || 'Échec du test' });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erreur lors du test';
      setEmailTestResult({ ok: false, message: msg });
    } finally {
      setIsTestingEmail(false);
    }
  };

  const handleSaveModules = async () => {
    if (!modules || !branding) return;

    setIsSaving(true);
    try {
      const updatedConfig = {
        ...branding,
        modules,
      };

      const response = await api.put<ApiResponse<unknown>>(
        '/api/admin/branding',
        { config: JSON.stringify(updatedConfig) }
      );

      if (response.success) {
        toast({
          title: 'Modules enregistrés',
          description: 'La configuration des modules a été mise à jour',
        });
        await reloadBranding();
      }
    } catch (error) {
      console.error('Erreur save modules:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'enregistrer les modules',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveFederation = async () => {
    setIsSavingFederation(true);
    try {
      const response = await api.put<ApiResponse<FederationSettingsPayload>>('/api/admin/federation/settings', {
        autoShareEventsToParent: federationSettings.autoShareEventsToParent,
      });
      const data = response.data;
      setFederationSettings((prev) => ({
        ...prev,
        canConfigureAutoShare: data.canConfigureAutoShare,
        autoShareEventsToParent: data.autoShareEventsToParent,
      }));
      toast({ title: 'Paramètres fédération enregistrés', description: 'Le partage automatique vers la région a été mis à jour.' });
    } catch (error) {
      console.error('Erreur sauvegarde fédération:', error);
      toast({ title: 'Erreur', description: 'Impossible d’enregistrer les paramètres de fédération.', variant: 'destructive' });
    } finally {
      setIsSavingFederation(false);
    }
  };

  const handleSaveGeneral = async () => {
    if (!branding) return;

    setIsSaving(true);
    try {
      const updatedConfig = {
        ...branding,
        app: {
          ...branding.app,
          name: generalSettings.appName,
        },
        organization: {
          ...branding.organization,
          name: generalSettings.organizationName,
          email: generalSettings.email,
        },
      };

      const response = await api.put<ApiResponse<unknown>>(
        '/api/admin/branding',
        { config: JSON.stringify(updatedConfig) }
      );

      if (response.success) {
        toast({
          title: 'Configuration enregistrée',
          description: 'Les paramètres généraux ont été mis à jour',
        });
        await reloadBranding();
      }
    } catch (error) {
      console.error('Erreur save general:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'enregistrer la configuration',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBranding = async () => {
    if (!branding) return;

    setIsSaving(true);
    try {
      const updatedConfig = {
        ...branding,
        colors: {
          ...branding.colors,
          ...brandingColors,
        },
      };

      const response = await api.put<ApiResponse<unknown>>(
        '/api/admin/branding',
        { config: JSON.stringify(updatedConfig) }
      );

      if (response.success) {
        toast({
          title: 'Branding enregistré',
          description: 'L\'apparence a été mise à jour',
        });
        await reloadBranding();
      }
    } catch (error) {
      console.error('Erreur save branding:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'enregistrer le branding',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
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
        credentials: 'include',
      });

      if (!response.ok) throw new Error('Upload failed');

      const result: unknown = await response.json();
      if (typeof result === 'object' && result !== null && 'success' in result && result.success === true) {
        toast({
          title: 'Logo uploadé',
          description: 'Le logo a été mis à jour avec succès',
        });
        setLogoFile(null);
        await reloadBranding();
      }
    } catch (error) {
      console.error('Erreur upload logo:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'uploader le logo',
        variant: 'destructive',
      });
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleResetBranding = async () => {
    setIsResetting(true);
    try {
      const response = await api.post<ApiResponse<unknown>>('/api/admin/branding/reset');

      if (response.success) {
        toast({
          title: 'Branding réinitialisé',
          description: 'La configuration a été restaurée par défaut',
        });
        await reloadBranding();
      }
    } catch (error) {
      console.error('Erreur reset branding:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de réinitialiser le branding',
        variant: 'destructive',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setLogoPreview(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  if (!branding) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Paramètres</h1>
        <p className="text-muted-foreground mt-2">
          Gérez la configuration de votre application
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className={`grid w-full ${canManageAdmins ? 'grid-cols-7' : 'grid-cols-6'}`}>
          <TabsTrigger value="general">
            <SettingsIcon className="h-4 w-4 mr-2" />
            Général
          </TabsTrigger>
          <TabsTrigger value="modules">
            <Wrench className="h-4 w-4 mr-2" />
            Modules
          </TabsTrigger>
          <TabsTrigger value="branding">
            <Palette className="h-4 w-4 mr-2" />
            Apparence
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-4 w-4 mr-2" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="federation">
            <Shield className="h-4 w-4 mr-2" />
            Fédération
          </TabsTrigger>
          <TabsTrigger value="email">
            <Mail className="h-4 w-4 mr-2" />
            Email
          </TabsTrigger>
          {canManageAdmins && (
            <TabsTrigger value="admins">
              <Users className="h-4 w-4 mr-2" />
              Admins
            </TabsTrigger>
          )}
        </TabsList>

        <SettingsGeneralModulesTabs
          generalSettings={generalSettings}
          setGeneralSettings={setGeneralSettings}
          onSaveGeneral={handleSaveGeneral}
          modules={modules}
          onToggleModule={handleToggleModule}
          onSaveModules={handleSaveModules}
          isSaving={isSaving}
        />

        <SettingsBrandingTab
          logoPreview={logoPreview}
          logoFile={logoFile}
          isUploadingLogo={isUploadingLogo}
          onLogoChange={handleLogoChange}
          onLogoUpload={handleLogoUpload}
          brandingColors={brandingColors}
          setBrandingColors={setBrandingColors}
          onResetBranding={handleResetBranding}
          onSaveBranding={handleSaveBranding}
          isResetting={isResetting}
          isSaving={isSaving}
        />

        <SettingsFederationNotificationsTabs
          federationSettings={federationSettings}
          setFederationSettings={setFederationSettings}
          onSaveFederation={handleSaveFederation}
          isSavingFederation={isSavingFederation}
          notificationSettings={notificationSettings}
          setNotificationSettings={setNotificationSettings}
          onSaveGeneral={handleSaveGeneral}
          isSaving={isSaving}
        />

        <SettingsEmailTab
          emailConfig={emailConfig}
          setEmailConfig={setEmailConfig}
          hasStoredEmailConfig={Boolean(emailConfigData?.data)}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          emailTestResult={emailTestResult}
          isTestingEmail={isTestingEmail}
          isSavingEmail={isSavingEmail}
          onTestEmail={handleTestEmail}
          onSaveEmail={handleSaveEmail}
          primaryColor={branding.colors?.primary || '#00a844'}
          appShortName={branding.app?.shortName || 'Votre app'}
          organizationFullName={branding.organization?.fullName || 'Votre organisation'}
          onOpenBrandingTab={() => setActiveTab('branding')}
        />

        {/* Administrators Tab */}
        {canManageAdmins && (
          <TabsContent value="admins" className="space-y-6">
            <AdministratorsTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
