'use client';

import type { Dispatch, SetStateAction } from 'react';
import { AlertCircle, Loader2, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { TabsContent } from '@/components/ui/tabs';
import {
  MODULE_ICONS,
  MODULE_KEYS,
  type GeneralSettingsState,
  type ModulesConfig,
} from './settings-types';

interface SettingsGeneralModulesTabsProps {
  generalSettings: GeneralSettingsState;
  setGeneralSettings: Dispatch<SetStateAction<GeneralSettingsState>>;
  onSaveGeneral: () => Promise<void>;
  modules: ModulesConfig | null;
  onToggleModule: (moduleKey: keyof ModulesConfig) => void;
  onSaveModules: () => Promise<void>;
  isSaving: boolean;
}

export function SettingsGeneralModulesTabs({
  generalSettings,
  setGeneralSettings,
  onSaveGeneral,
  modules,
  onToggleModule,
  onSaveModules,
  isSaving,
}: SettingsGeneralModulesTabsProps) {
  return (
    <>
      <TabsContent value="general" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Configuration générale</CardTitle>
            <CardDescription>Informations de base de votre application</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="appName">Nom de l&apos;application</Label>
              <Input
                id="appName"
                value={generalSettings.appName}
                onChange={(e) =>
                  setGeneralSettings({ ...generalSettings, appName: e.target.value })
                }
                placeholder="Mon Application"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="orgName">Nom de l&apos;organisation</Label>
              <Input
                id="orgName"
                value={generalSettings.organizationName}
                onChange={(e) =>
                  setGeneralSettings({ ...generalSettings, organizationName: e.target.value })
                }
                placeholder="Mon Organisation"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email de contact</Label>
              <Input
                id="email"
                type="email"
                value={generalSettings.email}
                onChange={(e) =>
                  setGeneralSettings({ ...generalSettings, email: e.target.value })
                }
                placeholder="contact@exemple.fr"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="timezone">Fuseau horaire</Label>
                <Select
                  value={generalSettings.timezone}
                  onValueChange={(value) =>
                    setGeneralSettings({ ...generalSettings, timezone: value })
                  }
                >
                  <SelectTrigger id="timezone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Europe/Paris">Europe/Paris (GMT+1)</SelectItem>
                    <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                    <SelectItem value="America/New_York">America/New_York (GMT-5)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="language">Langue par défaut</Label>
                <Select
                  value={generalSettings.language}
                  onValueChange={(value) =>
                    setGeneralSettings({ ...generalSettings, language: value })
                  }
                >
                  <SelectTrigger id="language">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fr">Français</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="itemsPerPage">Éléments par page</Label>
              <Select
                value={generalSettings.itemsPerPage}
                onValueChange={(value) =>
                  setGeneralSettings({ ...generalSettings, itemsPerPage: value })
                }
              >
                <SelectTrigger id="itemsPerPage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={() => void onSaveGeneral()} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Enregistrement...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Enregistrer
              </>
            )}
          </Button>
        </div>
      </TabsContent>

      <TabsContent value="modules" className="space-y-6">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Les modules désactivés seront masqués du site public et ne pourront pas être modifiés.
          </AlertDescription>
        </Alert>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {modules &&
            MODULE_KEYS.map((moduleKey) => {
              const moduleConfig = modules[moduleKey];
              const Icon = MODULE_ICONS[moduleKey];

              return (
                <Card key={moduleKey} className={!moduleConfig.enabled ? 'opacity-60' : ''}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${moduleConfig.enabled ? 'bg-primary/10' : 'bg-muted'}`}
                        >
                          <Icon
                            className={`h-5 w-5 ${moduleConfig.enabled ? 'text-primary' : 'text-muted-foreground'}`}
                          />
                        </div>
                        <div>
                          <CardTitle className="text-base">{moduleConfig.label}</CardTitle>
                          <CardDescription className="text-sm mt-1">
                            {moduleConfig.description}
                          </CardDescription>
                        </div>
                      </div>
                      <Switch
                        aria-label={`Activer ${moduleConfig.label}`}
                        checked={moduleConfig.enabled}
                        onCheckedChange={() => onToggleModule(moduleKey)}
                      />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2 text-sm">
                      <div
                        className={`w-2 h-2 rounded-full ${moduleConfig.enabled ? 'bg-success' : 'bg-muted-foreground'}`}
                      />
                      <span className="text-muted-foreground">
                        {moduleConfig.enabled ? 'Activé' : 'Désactivé'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
        </div>

        <div className="flex justify-end">
          <Button onClick={() => void onSaveModules()} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Enregistrement...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Enregistrer
              </>
            )}
          </Button>
        </div>
      </TabsContent>
    </>
  );
}
