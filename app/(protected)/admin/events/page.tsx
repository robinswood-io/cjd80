'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys, type PaginatedResponse } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plus, Pencil, Trash2, Users, Calendar, MapPin, Eye, WalletCards } from 'lucide-react';
import EventDetailModal from '@/components/event-detail-modal';
import { useModuleStatus } from '@/hooks/use-module-guard';
import { ModuleDisabledAlert } from '@/components/admin/module-disabled-alert';
import { EventFormDialog } from './_components/EventFormDialog';
import { EventInscriptionsDialog } from './_components/EventInscriptionsDialog';
import {
  buildEventPayload,
  defaultEventForm,
  fromEventDetail,
  getStatusColor,
  getStatusLabel,
  toEventDetail,
  type CreateEventPayload,
  type Event,
  type EventFormState,
  type Inscription,
} from './_components/events-types';

/**
 * Page Gestion Événements Admin
 * CRUD complet sur les événements avec gestion des inscriptions
 */
export default function AdminEventsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isEnabled: moduleEnabled } = useModuleStatus('events');
  const [nowMs] = useState(() => Date.now());
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showInscriptionsModal, setShowInscriptionsModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [formData, setFormData] = useState<EventFormState>(defaultEventForm);

  // Query pour lister les événements
  const { data: eventsResponse, isLoading, error: eventsError } = useQuery({
    queryKey: queryKeys.events.list({ page, limit: 20 }),
    queryFn: () => api.get<PaginatedResponse<Event>>('/api/admin/events', { page, limit: 20 }),
  });

  // Query pour les inscriptions d'un événement
  const { data: inscriptions } = useQuery({
    queryKey: queryKeys.events.inscriptions(selectedEvent?.id || ''),
    queryFn: () => api.get<Inscription[]>(`/api/events/${selectedEvent?.id}/inscriptions`),
    enabled: !!selectedEvent && showInscriptionsModal,
  });

  // Mutation pour créer un événement
  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => api.post('/api/events', payload),
    onSuccess: () => {
      toast({
        title: 'Événement créé',
        description: "L'événement a été créé avec succès",
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
      setShowCreateModal(false);
      setFormData(defaultEventForm);
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message,
        variant: 'destructive',
      });
    },
  });

  // Mutation pour mettre à jour un événement
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Event> }) =>
      api.put(`/api/events/${id}`, payload),
    onSuccess: () => {
      toast({
        title: 'Événement mis à jour',
        description: "L'événement a été modifié avec succès",
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
      setShowEditModal(false);
      setSelectedEvent(null);
      setFormData(defaultEventForm);
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message,
        variant: 'destructive',
      });
    },
  });

  // Mutation pour supprimer un événement
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/events/${id}`),
    onSuccess: () => {
      toast({
        title: 'Événement supprimé',
        description: "L'événement a été supprimé avec succès",
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message,
        variant: 'destructive',
      });
    },
  });

  const handleCreate = () => {
    if (!formData.title || !formData.date) {
      toast({
        title: 'Erreur',
        description: 'Le titre et la date sont obligatoires',
        variant: 'destructive',
      });
      return;
    }

    createMutation.mutate(buildEventPayload(formData));
  };

  const handleEdit = () => {
    if (!selectedEvent) return;

    updateMutation.mutate({
      id: selectedEvent.id,
      payload: buildEventPayload(formData),
    });
  };

  const handleDelete = (id: string, title: string) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer l'événement "${title}" ?`)) {
      deleteMutation.mutate(id);
    }
  };

  const openEditModal = (event: Event) => {
    setSelectedEvent(event);
    setFormData({
      title: event.title,
      description: event.description || '',
      date: new Date(event.date).toISOString().slice(0, 16),
      location: event.location || '',
      maxParticipants: event.maxParticipants?.toString() || '',
      helloAssoLink: event.helloAssoLink || '',
      status: event.status,
      showInscriptionsCount: event.showInscriptionsCount ?? true,
      showAvailableSeats: event.showAvailableSeats ?? true,
      allowUnsubscribe: event.allowUnsubscribe ?? false,
      redUnsubscribeButton: event.redUnsubscribeButton ?? false,
      buttonMode: event.buttonMode ?? 'subscribe',
      customButtonText: event.customButtonText ?? '',
    });
    setShowEditModal(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (eventsError) {
    return (
      <div className="container py-8">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Erreur</CardTitle>
            <CardDescription>Impossible de charger les événements</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{eventsError.message}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const events = eventsResponse?.data ?? [];
  const total = eventsResponse?.total ?? 0;
  const limit = eventsResponse?.limit ?? 20;

  return (
    <div className="container py-8 space-y-8">
      {!moduleEnabled && <ModuleDisabledAlert moduleName="Événements" />}

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestion des Événements</h1>
          <p className="text-muted-foreground">
            Créez et gérez les événements de l'association
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} disabled={!moduleEnabled}>
          <Plus className="h-4 w-4 mr-2" />
          Créer un événement
        </Button>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Publiés</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success-dark">
              {events.filter((e: Event) => e.status === 'published').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Inscriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {events.reduce((sum: number, e: Event) => sum + (e.inscriptionCount || 0), 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">À venir</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-info-dark">
              {events.filter((e: Event) => new Date(e.date).getTime() > nowMs).length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="events-list">
        <CardHeader>
          <CardTitle>Liste des événements</CardTitle>
          <CardDescription>
            {total} événement(s) au total
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table data-testid="events-table">
            <TableHeader>
              <TableRow>
                <TableHead>Titre</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Lieu</TableHead>
                <TableHead>Inscriptions</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.length > 0 ? (
                events.map((event: Event) => (
                  <TableRow key={event.id}>
                    <TableCell className="font-medium max-w-xs">
                      <div className="flex flex-col gap-1">
                        <span>{event.title}</span>
                        {event.description ? (
                          <p className="event-description text-xs text-muted-foreground whitespace-pre-line">
                            {event.description}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">
                          {new Date(event.date).toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {event.location ? (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{event.location}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedEvent(event);
                            setShowDetailModal(true);
                          }}
                          className="flex items-center gap-2 h-auto py-1 justify-start"
                          title="Voir détails, inscriptions et désinscriptions"
                          data-testid="event-inscriptions-button"
                        >
                          <Users className="h-4 w-4 text-success" />
                          <span className="font-medium">{event.inscriptionCount || 0}</span>
                          <span className="text-xs text-muted-foreground">inscrits</span>
                        </Button>
                        {(event.unsubscriptionCount ?? 0) > 0 && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground pl-1">
                            <span className="text-error-dark">✗</span>
                            <span>{event.unsubscriptionCount}</span>
                            <span>absence{(event.unsubscriptionCount ?? 0) > 1 ? 's' : ''}</span>
                          </div>
                        )}
                        {event.maxParticipants && (
                          <div className="text-xs text-muted-foreground pl-1">
                            <span className="font-medium">{event.inscriptionCount || 0}</span>
                            <span> / {event.maxParticipants} places</span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(event.status)}>
                        {getStatusLabel(event.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setSelectedEvent(event);
                            setShowDetailModal(true);
                          }}
                          title="Voir détails et inscriptions"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          asChild
                          title="Pilotage opérationnel"
                        >
                          <Link href={`/admin/events/${event.id}/operations`}>
                            <WalletCards className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(event)}
                          title="Éditer"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(event.id, event.title)}
                          disabled={deleteMutation.isPending}
                          title="Supprimer"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Aucun événement trouvé
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {/* Pagination */}
          {Math.ceil(total / limit) > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Précédent
              </Button>
              <div className="flex items-center px-4 text-sm">
                Page {page} sur {Math.ceil(total / limit)}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(Math.ceil(total / limit), p + 1))}
                disabled={page === Math.ceil(total / limit)}
              >
                Suivant
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <EventFormDialog
        mode="create"
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
      />

      <EventFormDialog
        mode="edit"
        open={showEditModal}
        onOpenChange={setShowEditModal}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleEdit}
        isPending={updateMutation.isPending}
      />

      <EventInscriptionsDialog
        open={showInscriptionsModal}
        onOpenChange={setShowInscriptionsModal}
        selectedEvent={selectedEvent}
        inscriptions={inscriptions}
      />

      {/* Modal de détails avec inscriptions et désinscriptions */}
      <EventDetailModal
        open={showDetailModal}
        onOpenChange={setShowDetailModal}
        event={selectedEvent ? toEventDetail(selectedEvent) : null}
        onEdit={(event) => {
          setShowDetailModal(false);
          openEditModal(fromEventDetail(event));
        }}
      />
    </div>
  );
}
