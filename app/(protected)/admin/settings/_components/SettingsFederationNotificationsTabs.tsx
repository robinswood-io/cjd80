'use client';

import type { Dispatch, SetStateAction } from 'react';
import { AlertCircle, Loader2, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { TabsContent } from '@/components/ui/tabs';
import type {
  FederationSettingsState,
  NotificationSettingsState,
} from './settings-types';

interface SettingsFederationNotificationsTabsProps {
  federationSettings: FederationSettingsState;
  setFederationSettings: Dispatch<SetStateAction<FederationSettingsState>>;
  onSaveFederation: () => Promise<void>;
  isSavingFederation: boolean;
  notificationSettings: NotificationSettingsState;
  setNotificationSettings: Dispatch<SetStateAction<NotificationSettingsState>>;
  onSaveGeneral: () => Promise<void>;
  isSaving: boolean;
}

export function SettingsFederationNotificationsTabs({
  federationSettings,
  setFederationSettings,
  onSaveFederation,
  isSavingFederation,
  notificationSettings,
  setNotificationSettings,
  onSaveGeneral,
  isSaving,
}: SettingsFederationNotificationsTabsProps) {
  return (
    <>
      <TabsContent value="federation" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Fédération régionale</CardTitle>
            <CardDescription>
              Contrôlez la remontée automatique des événements de cette section vers son bureau
              régional.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {!federationSettings.canConfigureAutoShare && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Aucun lien actif section → région n’est configuré pour cette instance. Le partage
                  automatique est indisponible.
                </AlertDescription>
              </Alert>
            )}
            {federationSettings.relationLabel && (
              <div className="text-sm text-muted-foreground">
                Lien actif :{' '}
                <span className="font-medium text-foreground">
                  {federationSettings.relationLabel}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-1">
                <Label htmlFor="federation-auto-share">
                  Remonter automatiquement les événements à la région
                </Label>
                <p className="text-sm text-muted-foreground">
                  Les événements publiés par la section sont proposés à la région dans sa vue admin
                  dédiée, sans affichage public régional par défaut.
                </p>
              </div>
              <Switch
                id="federation-auto-share"
                checked={federationSettings.autoShareEventsToParent}
                disabled={!federationSettings.canConfigureAutoShare || isSavingFederation}
                onCheckedChange={(checked) =>
                  setFederationSettings({
                    ...federationSettings,
                    autoShareEventsToParent: checked,
                  })
                }
              />
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => void onSaveFederation()}
                disabled={!federationSettings.canConfigureAutoShare || isSavingFederation}
              >
                {isSavingFederation ? (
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
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="notifications" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Paramètres généraux</CardTitle>
            <CardDescription>Activez ou désactivez les canaux de notification</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-email">Notifications par email</Label>
                <p className="text-sm text-muted-foreground">
                  Envoyer des notifications par email aux utilisateurs
                </p>
              </div>
              <Switch
                id="notif-email"
                checked={notificationSettings.enableEmailNotifications}
                onCheckedChange={(checked) =>
                  setNotificationSettings({
                    ...notificationSettings,
                    enableEmailNotifications: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-push">Notifications push</Label>
                <p className="text-sm text-muted-foreground">
                  Envoyer des notifications push sur navigateur
                </p>
              </div>
              <Switch
                id="notif-push"
                checked={notificationSettings.enablePushNotifications}
                onCheckedChange={(checked) =>
                  setNotificationSettings({
                    ...notificationSettings,
                    enablePushNotifications: checked,
                  })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Types de notifications</CardTitle>
            <CardDescription>
              Choisissez quels événements déclenchent des notifications
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-new-idea">Nouvelle idée</Label>
                <p className="text-sm text-muted-foreground">
                  Notifier lors de la publication d&apos;une nouvelle idée
                </p>
              </div>
              <Switch
                id="notif-new-idea"
                checked={notificationSettings.notifyOnNewIdea}
                onCheckedChange={(checked) =>
                  setNotificationSettings({ ...notificationSettings, notifyOnNewIdea: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-new-event">Nouvel événement</Label>
                <p className="text-sm text-muted-foreground">
                  Notifier lors de la création d&apos;un nouvel événement
                </p>
              </div>
              <Switch
                id="notif-new-event"
                checked={notificationSettings.notifyOnNewEvent}
                onCheckedChange={(checked) =>
                  setNotificationSettings({ ...notificationSettings, notifyOnNewEvent: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-event-update">Modification d&apos;événement</Label>
                <p className="text-sm text-muted-foreground">
                  Notifier les inscrits lors d&apos;une modification d&apos;événement
                </p>
              </div>
              <Switch
                id="notif-event-update"
                checked={notificationSettings.notifyOnEventUpdate}
                onCheckedChange={(checked) =>
                  setNotificationSettings({
                    ...notificationSettings,
                    notifyOnEventUpdate: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-new-inscription">Nouvelle inscription</Label>
                <p className="text-sm text-muted-foreground">
                  Notifier les admins lors d&apos;une inscription à un événement
                </p>
              </div>
              <Switch
                id="notif-new-inscription"
                checked={notificationSettings.notifyOnNewInscription}
                onCheckedChange={(checked) =>
                  setNotificationSettings({
                    ...notificationSettings,
                    notifyOnNewInscription: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notif-loan-request">Demande de prêt</Label>
                <p className="text-sm text-muted-foreground">
                  Notifier lors d&apos;une nouvelle demande de prêt de matériel
                </p>
              </div>
              <Switch
                id="notif-loan-request"
                checked={notificationSettings.notifyOnLoanRequest}
                onCheckedChange={(checked) =>
                  setNotificationSettings({
                    ...notificationSettings,
                    notifyOnLoanRequest: checked,
                  })
                }
              />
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
    </>
  );
}
