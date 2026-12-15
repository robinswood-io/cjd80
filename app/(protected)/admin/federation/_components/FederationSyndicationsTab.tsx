'use client';

import { Check, RotateCw, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TabsContent } from '@/components/ui/tabs';
import {
  formatDate,
  statusLabels,
  type Organization,
  type Syndication,
} from './federation-types';

interface FederationSyndicationsTabProps {
  sourceSections: Organization[];
  syndications: Syndication[];
  syndicationFilter: string;
  setSyndicationFilter: (value: string) => void;
  syndicationDirectionFilter: string;
  setSyndicationDirectionFilter: (value: string) => void;
  syndicationSourceFilter: string;
  setSyndicationSourceFilter: (value: string) => void;
  syndicationSyncFilter: string;
  setSyndicationSyncFilter: (value: string) => void;
  syndicationAgendaFilter: string;
  setSyndicationAgendaFilter: (value: string) => void;
  onUpdateSyndication: (payload: { id: string; status: string; includeInAgenda?: boolean }) => void;
  onSyncSyndication: (id: string) => void;
  isSyncingSyndication: boolean;
}

export function FederationSyndicationsTab({
  sourceSections,
  syndications,
  syndicationFilter,
  setSyndicationFilter,
  syndicationDirectionFilter,
  setSyndicationDirectionFilter,
  syndicationSourceFilter,
  setSyndicationSourceFilter,
  syndicationSyncFilter,
  setSyndicationSyncFilter,
  syndicationAgendaFilter,
  setSyndicationAgendaFilter,
  onUpdateSyndication,
  onSyncSyndication,
  isSyncingSyndication,
}: FederationSyndicationsTabProps) {
  return (
    <TabsContent value="syndications" className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Vue région — événements remontés par les sections</CardTitle>
            <CardDescription>
              Ces événements restent admin-only par défaut : ils ne sont pas affichés sur le front
              public régional.
            </CardDescription>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <Select value={syndicationFilter} onValueChange={setSyndicationFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous statuts</SelectItem>
                <SelectItem value="proposed">Proposés</SelectItem>
                <SelectItem value="accepted">Acceptés</SelectItem>
                <SelectItem value="rejected">Refusés</SelectItem>
                <SelectItem value="revoked">Révoqués</SelectItem>
                <SelectItem value="auto_accepted">Auto-acceptés</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={syndicationDirectionFilter}
              onValueChange={setSyndicationDirectionFilter}
            >
              <SelectTrigger>
                <SelectValue placeholder="Flux" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous flux</SelectItem>
                <SelectItem value="upward">Sections → Région</SelectItem>
                <SelectItem value="downward">Région → Sections</SelectItem>
                <SelectItem value="lateral">Latéral</SelectItem>
              </SelectContent>
            </Select>
            <Select value={syndicationSourceFilter} onValueChange={setSyndicationSourceFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Section" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes sections</SelectItem>
                {sourceSections.map((section) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={syndicationSyncFilter} onValueChange={setSyndicationSyncFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Sync" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toute sync</SelectItem>
                <SelectItem value="received">Reçu</SelectItem>
                <SelectItem value="synced">Synchronisé</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="failed">Échec</SelectItem>
                <SelectItem value="local">Local</SelectItem>
              </SelectContent>
            </Select>
            <Select value={syndicationAgendaFilter} onValueChange={setSyndicationAgendaFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Agenda" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tout agenda</SelectItem>
                <SelectItem value="false">Admin-only</SelectItem>
                <SelectItem value="true">Inclus agenda</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Événement</TableHead>
                <TableHead>Flux</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Agenda</TableHead>
                <TableHead>Sync</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {syndications.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Aucune demande fédérée.
                  </TableCell>
                </TableRow>
              ) : (
                syndications.map((syndication) => (
                  <TableRow key={syndication.id}>
                    <TableCell>
                      <div className="font-medium">{syndication.eventTitle}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(syndication.eventDate)} ·{' '}
                        {syndication.eventLocation ?? 'Lieu non renseigné'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {syndication.sourceName} → {syndication.targetName}
                      </div>
                      <Badge variant="outline">
                        {syndication.direction === 'upward'
                          ? 'Section → Région'
                          : 'Région → Section'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge>{statusLabels[syndication.status] ?? syndication.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {syndication.includeInAgenda ? (
                        <Badge variant="outline">Inclus</Badge>
                      ) : (
                        <span className="text-muted-foreground">Non</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Badge
                          variant={syndication.syncStatus === 'failed' ? 'destructive' : 'outline'}
                        >
                          {syndication.syncStatus ?? 'local'}
                        </Badge>
                        {syndication.targetInstanceUrl && (
                          <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                            {syndication.targetInstanceUrl}
                          </span>
                        )}
                        {syndication.syncError && (
                          <span
                            className="text-xs text-destructive truncate max-w-[220px]"
                            title={syndication.syncError}
                          >
                            {syndication.syncError}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onUpdateSyndication({
                            id: syndication.id,
                            status: 'accepted',
                            includeInAgenda: true,
                          })
                        }
                      >
                        <Check className="h-4 w-4 mr-1" /> Accepter
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onUpdateSyndication({
                            id: syndication.id,
                            status: 'rejected',
                            includeInAgenda: false,
                          })
                        }
                      >
                        <X className="h-4 w-4 mr-1" /> Refuser
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSyncSyndication(syndication.id)}
                        disabled={isSyncingSyndication}
                      >
                        <RotateCw className="h-4 w-4 mr-1" /> Sync
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
