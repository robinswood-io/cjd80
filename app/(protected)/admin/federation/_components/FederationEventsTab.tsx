'use client';

import type { Dispatch, SetStateAction } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Send } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TabsContent } from '@/components/ui/tabs';
import {
  formatDate,
  type EventItem,
  type Organization,
} from './federation-types';

interface FederationEventsTabProps {
  organizations: Organization[];
  regions: Organization[];
  sections: Organization[];
  events: EventItem[];
  eventId: string;
  setEventId: (value: string) => void;
  sourceOrganizationId: string;
  setSourceOrganizationId: (value: string) => void;
  selectedEvent: EventItem | undefined;
  targetOrganizationId: string;
  setTargetOrganizationId: (value: string) => void;
  targetOrganizationIds: string[];
  setTargetOrganizationIds: Dispatch<SetStateAction<string[]>>;
  selectedTargetsLabel: string;
  onProposeUpward: () => void;
  isProposingUpward: boolean;
  onPublishDownward: () => void;
  isPublishingDownward: boolean;
}

export function FederationEventsTab({
  organizations,
  regions,
  sections,
  events,
  eventId,
  setEventId,
  sourceOrganizationId,
  setSourceOrganizationId,
  selectedEvent,
  targetOrganizationId,
  setTargetOrganizationId,
  targetOrganizationIds,
  setTargetOrganizationIds,
  selectedTargetsLabel,
  onProposeUpward,
  isProposingUpward,
  onPublishDownward,
  isPublishingDownward,
}: FederationEventsTabProps) {
  return (
    <TabsContent value="events" className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Partager un événement</CardTitle>
          <CardDescription>
            Flux montant Section → Région, ou descendant Région → Sections.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="fed-event-select">Événement</Label>
              <Select
                value={eventId || 'none'}
                onValueChange={(value) => setEventId(value === 'none' ? '' : value)}
              >
                <SelectTrigger id="fed-event-select">
                  <SelectValue placeholder="Sélectionner un événement" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sélectionner</SelectItem>
                  {events.map((event) => (
                    <SelectItem key={event.id} value={event.id}>
                      {event.title} — {formatDate(event.date)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fed-event-source">Organisation source</Label>
              <Select
                value={sourceOrganizationId || 'auto'}
                onValueChange={(value) => setSourceOrganizationId(value === 'auto' ? '' : value)}
              >
                <SelectTrigger id="fed-event-source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Organisation de l’événement</SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border p-3 text-sm text-muted-foreground">
              {selectedEvent ? (
                <>
                  <div className="font-medium text-foreground">{selectedEvent.title}</div>
                  <div>{formatDate(selectedEvent.date)}</div>
                  <div>{selectedEvent.location ?? 'Lieu non renseigné'}</div>
                </>
              ) : (
                'Choisissez un événement à fédérer.'
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ArrowUpFromLine className="h-5 w-5" /> Section → Région
                </CardTitle>
                <CardDescription>
                  Proposer un événement local à une région mère.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label htmlFor="fed-event-region">Région cible</Label>
                <Select
                  value={targetOrganizationId || 'none'}
                  onValueChange={(value) =>
                    setTargetOrganizationId(value === 'none' ? '' : value)
                  }
                >
                  <SelectTrigger id="fed-event-region">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sélectionner une région</SelectItem>
                    {regions.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={onProposeUpward}
                  disabled={!eventId || !targetOrganizationId || isProposingUpward}
                >
                  <Send className="h-4 w-4 mr-2" /> Proposer à la région
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ArrowDownToLine className="h-5 w-5" /> Région → Sections
                </CardTitle>
                <CardDescription>
                  Publier un événement régional vers des sections explicitement liées.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label htmlFor="fed-event-sections">Sections cibles</Label>
                <Select
                  value="add"
                  onValueChange={(value) => {
                    if (value !== 'add' && !targetOrganizationIds.includes(value)) {
                      setTargetOrganizationIds([...targetOrganizationIds, value]);
                    }
                  }}
                >
                  <SelectTrigger id="fed-event-sections">
                    <SelectValue placeholder="Ajouter une section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="add">Ajouter une section</SelectItem>
                    {sections.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {targetOrganizationIds.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {targetOrganizationIds.map((id) => {
                      const orgName = organizations.find((org) => org.id === id)?.name;
                      return (
                        <Badge key={id} variant="outline" className="gap-1">
                          {orgName}
                          <button
                            type="button"
                            aria-label={`Retirer ${orgName ?? id}`}
                            onClick={() =>
                              setTargetOrganizationIds(
                                targetOrganizationIds.filter((targetId) => targetId !== id),
                              )
                            }
                          >
                            ×
                          </button>
                        </Badge>
                      );
                    })}
                  </div>
                )}
                <Button
                  onClick={onPublishDownward}
                  disabled={
                    !eventId || targetOrganizationIds.length === 0 || isPublishingDownward
                  }
                >
                  <Send className="h-4 w-4 mr-2" /> Publier vers{' '}
                  {selectedTargetsLabel || 'les sections'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
