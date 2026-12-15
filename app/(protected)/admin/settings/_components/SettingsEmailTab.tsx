'use client';

import type { Dispatch, SetStateAction } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  Save,
  Send,
  Server,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { TabsContent } from '@/components/ui/tabs';
import type { EmailConfigState } from './settings-types';

interface SettingsEmailTabProps {
  emailConfig: EmailConfigState;
  setEmailConfig: Dispatch<SetStateAction<EmailConfigState>>;
  hasStoredEmailConfig: boolean;
  showPassword: boolean;
  setShowPassword: Dispatch<SetStateAction<boolean>>;
  emailTestResult: { ok: boolean; message: string } | null;
  isTestingEmail: boolean;
  isSavingEmail: boolean;
  onTestEmail: () => Promise<void>;
  onSaveEmail: () => Promise<void>;
  primaryColor: string;
  appShortName: string;
  organizationFullName: string;
  onOpenBrandingTab: () => void;
}

export function SettingsEmailTab({
  emailConfig,
  setEmailConfig,
  hasStoredEmailConfig,
  showPassword,
  setShowPassword,
  emailTestResult,
  isTestingEmail,
  isSavingEmail,
  onTestEmail,
  onSaveEmail,
  primaryColor,
  appShortName,
  organizationFullName,
  onOpenBrandingTab,
}: SettingsEmailTabProps) {
  return (
    <TabsContent value="email" className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-info-light">
              <Server className="h-5 w-5 text-info-dark" />
            </div>
            <div>
              <CardTitle>Serveur d&apos;envoi (SMTP)</CardTitle>
              <CardDescription>
                Configurez le serveur d&apos;envoi pour les emails automatiques (notifications,
                propositions membres, etc.)
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="smtp-host">Serveur SMTP *</Label>
              <Input
                id="smtp-host"
                placeholder="ssl0.ovh.net"
                value={emailConfig.host}
                onChange={(e) => setEmailConfig({ ...emailConfig, host: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="smtp-port">Port</Label>
              <Input
                id="smtp-port"
                type="number"
                value={emailConfig.port}
                onChange={(e) => setEmailConfig({ ...emailConfig, port: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <Label htmlFor="smtp-secure">Connexion sécurisée (SSL/TLS)</Label>
              <p className="text-sm text-muted-foreground">
                Activé par défaut sur le port 465. Désactiver pour STARTTLS (port 587).
              </p>
            </div>
            <Switch
              id="smtp-secure"
              checked={emailConfig.secure}
              onCheckedChange={(checked) => setEmailConfig({ ...emailConfig, secure: checked })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="smtp-user">Identifiant SMTP</Label>
              <Input
                id="smtp-user"
                placeholder="user@domaine.fr"
                value={emailConfig.username}
                onChange={(e) => setEmailConfig({ ...emailConfig, username: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="smtp-pass">Mot de passe</Label>
              <div className="relative">
                <Input
                  id="smtp-pass"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={hasStoredEmailConfig ? '••••••••' : ''}
                  value={emailConfig.password}
                  onChange={(e) => setEmailConfig({ ...emailConfig, password: e.target.value })}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {hasStoredEmailConfig && !emailConfig.password && (
                <p className="text-xs text-muted-foreground">
                  Laisser vide pour conserver le mot de passe actuel
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="from-email">Email expéditeur *</Label>
              <Input
                id="from-email"
                type="email"
                placeholder="noreply@domaine.fr"
                value={emailConfig.fromEmail}
                onChange={(e) => setEmailConfig({ ...emailConfig, fromEmail: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="from-name">Nom d&apos;affichage</Label>
              <Input
                id="from-name"
                placeholder=""
                value={emailConfig.fromName}
                onChange={(e) => setEmailConfig({ ...emailConfig, fromName: e.target.value })}
              />
            </div>
          </div>

          {emailTestResult && (
            <Alert
              className={
                emailTestResult.ok ? 'border-success bg-success-light' : 'border-error bg-error-light'
              }
            >
              {emailTestResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-success-dark" />
              ) : (
                <XCircle className="h-4 w-4 text-error-dark" />
              )}
              <AlertDescription
                className={emailTestResult.ok ? 'text-success-dark' : 'text-error-dark'}
              >
                {emailTestResult.message}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Palette className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>Style des emails</CardTitle>
              <CardDescription>
                Les emails automatiques utilisent automatiquement la couleur principale définie dans
                l&apos;onglet Apparence.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border overflow-hidden text-sm">
            <div
              className="px-6 py-4 text-primary-foreground text-center"
              style={{ background: primaryColor }}
            >
              <p className="font-semibold">{appShortName}</p>
              <p className="text-xs opacity-80 mt-0.5">Notification administrative</p>
            </div>
            <div className="p-4 bg-background space-y-2">
              <p className="text-xs text-muted-foreground">Contenu de la notification...</p>
              <div
                className="inline-block text-primary-foreground text-xs px-4 py-2 rounded"
                style={{ background: primaryColor }}
              >
                Accéder au tableau de bord
              </div>
            </div>
            <div className="px-4 py-2 bg-muted text-center text-xs text-muted-foreground">
              {organizationFullName} — Notification automatique
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Modifiez la couleur principale dans l&apos;onglet{' '}
            <button
              type="button"
              onClick={onOpenBrandingTab}
              className="text-primary underline"
            >
              Apparence
            </button>{' '}
            pour changer le style des emails.
          </p>
        </CardContent>
      </Card>

      <div className="flex gap-3 justify-end">
        <Button
          variant="outline"
          onClick={() => void onTestEmail()}
          disabled={isTestingEmail || !emailConfig.host}
        >
          {isTestingEmail ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-2 h-4 w-4" />
          )}
          Tester la connexion
        </Button>
        <Button onClick={() => void onSaveEmail()} disabled={isSavingEmail}>
          {isSavingEmail ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Enregistrer
        </Button>
      </div>
    </TabsContent>
  );
}
