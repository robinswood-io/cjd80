'use client';

import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  formatCurrency,
  getDurationLabel,
  getDurationTypeLabel,
  getStatusLabel,
  getSubscriptionTypeCount,
  getSubscriptionTypeLabel,
  toSubscriptionsTab,
  type MemberSubscription,
  type SubscriptionStats,
  type SubscriptionStatusFilter,
  type SubscriptionType,
  type SubscriptionTypesTab,
} from './financial-types';

interface FinancialSubscriptionsTabProps {
  selectedYear: number;
  subscriptionTypesTab: SubscriptionTypesTab;
  setSubscriptionTypesTab: (tab: SubscriptionTypesTab) => void;
  subscriptionStats: SubscriptionStats | undefined;
  subscriptionStatusFilter: SubscriptionStatusFilter;
  setSubscriptionStatusFilter: (filter: SubscriptionStatusFilter) => void;
  filteredSubscriptions: MemberSubscription[];
  loadingSubscriptions: boolean;
  onOpenAssignModal: () => void;
  onRenewSubscription: (id: string) => void;
  onRevokeSubscription: (id: string) => void;
  subscriptionTypes: SubscriptionType[];
  loadingTypes: boolean;
  onOpenCreateTypeModal: () => void;
  onEditType: (type: SubscriptionType) => void;
  onRequestDeleteType: (type: SubscriptionType) => void;
}

export function FinancialSubscriptionsTab({
  selectedYear,
  subscriptionTypesTab,
  setSubscriptionTypesTab,
  subscriptionStats,
  subscriptionStatusFilter,
  setSubscriptionStatusFilter,
  filteredSubscriptions,
  loadingSubscriptions,
  onOpenAssignModal,
  onRenewSubscription,
  onRevokeSubscription,
  subscriptionTypes,
  loadingTypes,
  onOpenCreateTypeModal,
  onEditType,
  onRequestDeleteType,
}: FinancialSubscriptionsTabProps) {
  const [nowMs] = useState(() => Date.now());
  const soonThresholdMs = nowMs + 30 * 24 * 60 * 60 * 1000;

  return (
    <TabsContent value="cotisations" className="space-y-4">
      <Tabs
        defaultValue="members"
        value={subscriptionTypesTab}
        onValueChange={(v) => setSubscriptionTypesTab(toSubscriptionsTab(v))}
      >
        <TabsList>
          <TabsTrigger value="members">Membres avec Cotisation</TabsTrigger>
          <TabsTrigger value="types">Types de Cotisations</TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Montant Total</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-info-dark">
                  {formatCurrency((subscriptionStats?.totalAmount ?? 0) / 100)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Cotisations pour {selectedYear}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Adherents Actifs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-success">
                  {subscriptionStats?.activeMembers ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Cotisations actives</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-warning-dark">
                  {subscriptionStats?.expiringMembersCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">A renouveler</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Taux de Renouvellement</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {subscriptionStats?.renewalRate
                    ? `${subscriptionStats.renewalRate.toFixed(1)}%`
                    : '0%'}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Taux de renouvellement</p>
              </CardContent>
            </Card>
          </div>

          <div className="flex gap-2">
            {(['all', 'active', 'expired', 'pending'] as const).map((status) => (
              <Button
                key={status}
                variant={subscriptionStatusFilter === status ? 'default' : 'outline'}
                onClick={() => setSubscriptionStatusFilter(status)}
              >
                {status === 'all' ? 'Toutes' : getStatusLabel(status)}
              </Button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Membres avec Cotisation Active</CardTitle>
                  <CardDescription>{filteredSubscriptions.length} cotisation(s)</CardDescription>
                </div>
                <Button onClick={onOpenAssignModal}>
                  <Plus className="h-4 w-4 mr-2" />
                  Attribuer une Cotisation
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loadingSubscriptions ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Membre</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead>Expire</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSubscriptions.length > 0 ? (
                      filteredSubscriptions.map((subscription) => (
                        <TableRow key={subscription.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{subscription.memberName}</div>
                              <div className="text-sm text-muted-foreground">
                                {subscription.memberEmail}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge>{getSubscriptionTypeLabel(subscription.subscriptionType)}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(subscription.amountInCents / 100)}
                          </TableCell>
                          <TableCell>
                            {new Date(subscription.endDate).getTime() < soonThresholdMs && (
                              <Badge variant="destructive" className="mr-2">
                                🔥 Expire bientôt
                              </Badge>
                            )}
                            {getDurationLabel(subscription.endDate, nowMs)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onRenewSubscription(subscription.id)}
                                title="Renouveler"
                              >
                                🔄
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onRevokeSubscription(subscription.id)}
                                title="Révoquer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                          Aucune cotisation trouvee
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="types" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Types de Cotisations</CardTitle>
                  <CardDescription>{subscriptionTypes.length} type(s) défini(s)</CardDescription>
                </div>
                <Button onClick={onOpenCreateTypeModal}>
                  <Plus className="h-4 w-4 mr-2" />
                  Créer un Type
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loadingTypes ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nom</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead>Durée</TableHead>
                      <TableHead>Membres</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscriptionTypes.length > 0 ? (
                      subscriptionTypes.map((type) => (
                        <TableRow key={type.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{type.name}</div>
                              {type.description && (
                                <div className="text-sm text-muted-foreground">
                                  {type.description}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(type.amountInCents / 100)}
                          </TableCell>
                          <TableCell>{getDurationTypeLabel(type.durationType)}</TableCell>
                          <TableCell>{getSubscriptionTypeCount(type)} membre(s)</TableCell>
                          <TableCell>
                            <Badge variant={type.isActive ? 'default' : 'secondary'}>
                              {type.isActive ? 'Actif' : 'Inactif'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Modifier ${type.name}`}
                                onClick={() => onEditType(type)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Supprimer ${type.name}`}
                                onClick={() => onRequestDeleteType(type)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          Aucun type défini
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </TabsContent>
  );
}
