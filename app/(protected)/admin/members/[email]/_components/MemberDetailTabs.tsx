'use client';

import Link from 'next/link';
import { History, Link2, Loader2, Plus, Trash, UserCheck } from 'lucide-react';
import { NetworkSection } from '@/components/network/NetworkSection';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CONTACT_TYPE_CONFIG,
  getRelationTypeLabel,
  type Activity,
  type MemberContact,
  type MemberDetailsData,
  type OwnershipHistory,
} from './member-detail-types';

interface MemberDetailTabsProps {
  decodedEmail: string;
  details: MemberDetailsData | undefined;
  activities: Activity[];
  activitiesLoading: boolean;
  contacts: MemberContact[];
  contactsLoading: boolean;
  onOpenAddInteraction: () => void;
  onDeleteContact: (contactId: string) => void;
  isDeletingContact: boolean;
  ownershipHistory: OwnershipHistory[];
  ownershipLoading: boolean;
  onOpenAssign: () => void;
}

export function MemberDetailTabs({
  decodedEmail,
  details,
  activities,
  activitiesLoading,
  contacts,
  contactsLoading,
  onOpenAddInteraction,
  onDeleteContact,
  isDeletingContact,
  ownershipHistory,
  ownershipLoading,
  onOpenAssign,
}: MemberDetailTabsProps) {
  return (
    <Tabs defaultValue="activities" className="w-full">
      <TabsList className="grid w-full grid-cols-8">
        <TabsTrigger value="activities">Activité</TabsTrigger>
        <TabsTrigger value="tasks">Tâches</TabsTrigger>
        <TabsTrigger value="interactions">Interactions</TabsTrigger>
        <TabsTrigger value="tags">Tags</TabsTrigger>
        <TabsTrigger value="subscriptions">Cotisations</TabsTrigger>
        <TabsTrigger value="relations">Relations</TabsTrigger>
        <TabsTrigger value="network">Réseau</TabsTrigger>
        <TabsTrigger value="ownership">Responsabilité</TabsTrigger>
      </TabsList>

      <TabsContent value="activities" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Historique d&apos;activité</CardTitle>
            <CardDescription>{activities.length} activité(s)</CardDescription>
          </CardHeader>
          <CardContent>
            {activitiesLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : activities.length > 0 ? (
              <div className="space-y-3">
                {activities.map((activity) => (
                  <div key={activity.id} className="border-l-2 border-primary pl-3 py-2">
                    <p className="text-sm font-medium">{activity.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(activity.date).toLocaleString('fr-FR')}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune activité enregistrée</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="tasks" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Tâches de suivi</CardTitle>
            <CardDescription>{details?.tasks?.length || 0} tâche(s)</CardDescription>
          </CardHeader>
          <CardContent>
            {details?.tasks && details.tasks.length > 0 ? (
              <div className="space-y-3">
                {details.tasks.map((task) => (
                  <div key={task.id} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start">
                      <p className="font-medium">{task.title}</p>
                      <Badge variant={task.status === 'completed' ? 'default' : 'outline'}>
                        {task.status}
                      </Badge>
                    </div>
                    {task.dueDate && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Échéance: {new Date(task.dueDate).toLocaleDateString('fr-FR')}
                      </p>
                    )}
                    {task.priority && (
                      <Badge variant="outline" className="mt-2">
                        Priorité: {task.priority}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune tâche de suivi</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="interactions" className="space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Journal d&apos;interactions</CardTitle>
              <CardDescription>{contacts.length} interaction(s)</CardDescription>
            </div>
            <Button size="sm" onClick={onOpenAddInteraction}>
              <Plus className="h-4 w-4 mr-2" />
              Ajouter une interaction
            </Button>
          </CardHeader>
          <CardContent>
            {contactsLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : contacts.length > 0 ? (
              <div className="space-y-3">
                {[...contacts]
                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                  .map((contact) => {
                    const typeConfig = CONTACT_TYPE_CONFIG[contact.type];
                    return (
                      <div key={contact.id} className="border rounded-lg p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span
                                className={`text-xs font-medium px-2 py-0.5 rounded-full ${typeConfig.className}`}
                              >
                                {typeConfig.label}
                              </span>
                              <span className="font-medium text-sm">{contact.subject}</span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {new Date(contact.date).toLocaleDateString('fr-FR')}
                              {contact.duration ? ` · ${contact.duration} min` : ''}
                            </p>
                            {contact.description && (
                              <p className="text-sm mt-1">{contact.description}</p>
                            )}
                            {contact.notes && (
                              <p className="text-xs text-muted-foreground mt-1 italic">
                                {contact.notes}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Supprimer l'interaction ${contact.subject}`}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive flex-shrink-0"
                            onClick={() => onDeleteContact(contact.id)}
                            disabled={isDeletingContact}
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune interaction enregistrée</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="tags" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Tags</CardTitle>
            <CardDescription>{details?.tags?.length || 0} tag(s)</CardDescription>
          </CardHeader>
          <CardContent>
            {details?.tags && details.tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {details.tags.map((tag) => (
                  <Badge key={tag.id} variant="outline" style={{ borderColor: tag.color }}>
                    {tag.name}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucun tag assigné</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="subscriptions" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Cotisations</CardTitle>
            <CardDescription>{details?.subscriptions?.length || 0} cotisation(s)</CardDescription>
          </CardHeader>
          <CardContent>
            {details?.subscriptions && details.subscriptions.length > 0 ? (
              <div className="space-y-3">
                {details.subscriptions.map((sub) => (
                  <div key={sub.id} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium">{(sub.amountInCents / 100).toFixed(2)} €</p>
                        {sub.subscriptionType && (
                          <p className="text-sm text-muted-foreground capitalize">
                            {sub.subscriptionType}
                          </p>
                        )}
                      </div>
                      {sub.status && (
                        <Badge variant={sub.status === 'active' ? 'default' : 'outline'}>
                          {sub.status}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Du {new Date(sub.startDate).toLocaleDateString('fr-FR')} au{' '}
                      {new Date(sub.endDate).toLocaleDateString('fr-FR')}
                    </div>
                    {sub.paymentMethod && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Paiement: {sub.paymentMethod}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune cotisation enregistrée</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="relations" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Relations</CardTitle>
            <CardDescription>{details?.relations?.length || 0} relation(s)</CardDescription>
          </CardHeader>
          <CardContent>
            {details?.relations && details.relations.length > 0 ? (
              <div className="space-y-3">
                {details.relations.map((relation) => (
                  <Link
                    key={relation.id}
                    href={`/admin/members/${encodeURIComponent(relation.relatedMemberEmail)}`}
                    className="block border rounded-lg p-3 hover:bg-accent transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Link2 className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">
                            {relation.relatedMemberName || relation.relatedMemberEmail}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {getRelationTypeLabel(relation.relationType)}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">{relation.relationType}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune relation enregistrée</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="network" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Réseau</CardTitle>
            <CardDescription>Connexions avec d&apos;autres membres et mécènes</CardDescription>
          </CardHeader>
          <CardContent>
            <NetworkSection mode="live" ownerEmail={decodedEmail} ownerType="member" />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="ownership" className="space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Historique de responsabilité</CardTitle>
                <CardDescription>Créateurs et responsables successifs de ce membre</CardDescription>
              </div>
              <Button size="sm" onClick={onOpenAssign}>
                <UserCheck className="h-4 w-4 mr-2" />
                Attribuer
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {ownershipLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : ownershipHistory.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Aucun historique disponible
              </p>
            ) : (
              <div className="space-y-3">
                {ownershipHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30"
                  >
                    <History className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs">
                          {entry.action === 'created'
                            ? 'Créé'
                            : entry.action === 'assigned'
                              ? 'Attribué'
                              : 'Réattribué'}
                        </Badge>
                        <span className="text-sm">
                          {entry.action === 'created' ? (
                            <>
                              Créé et attribué à <strong>{entry.toEmail}</strong>
                            </>
                          ) : (
                            <>
                              {entry.fromEmail ? (
                                <>
                                  <strong>{entry.fromEmail}</strong> →{' '}
                                </>
                              ) : (
                                ''
                              )}
                              <strong>{entry.toEmail}</strong>
                            </>
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground ml-auto">
                          par {entry.adminEmail} ·{' '}
                          {new Date(entry.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="text-xs text-muted-foreground mt-1">{entry.note}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
