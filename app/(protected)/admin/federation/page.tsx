'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys, type PaginatedResponse } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Network } from 'lucide-react';
import { FederationOrganizationsTab } from './_components/FederationOrganizationsTab';
import { FederationEventsTab } from './_components/FederationEventsTab';
import { FederationFormsTab } from './_components/FederationFormsTab';
import { FederationSyndicationsTab } from './_components/FederationSyndicationsTab';
import {
  slugify,
  type EventItem,
  type FormItem,
  type FormSyndication,
  type NewNetworkForm,
  type NewOrganizationForm,
  type NewRelationForm,
  type Organization,
  type OrganizationNetwork,
  type OrganizationRelation,
  type OverviewPayload,
  type RotatedTokenInfo,
  type Syndication,
} from './_components/federation-types';

export default function AdminFederationPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newNetwork, setNewNetwork] = useState<NewNetworkForm>({
    slug: 'cjd-hauts-de-france',
    name: 'CJD Hauts-de-France',
    description: '',
  });
  const [newOrganization, setNewOrganization] = useState<NewOrganizationForm>({
    name: '',
    slug: '',
    type: 'section',
    networkId: '',
    parentOrganizationId: '',
    domain: '',
    instanceUrl: '',
  });
  const [newRelation, setNewRelation] = useState<NewRelationForm>({
    fromOrganizationId: '',
    toOrganizationId: '',
    relationType: 'region_section',
    federationToken: '',
    syncEnabled: true,
  });
  const [eventId, setEventId] = useState('');
  const [sourceOrganizationId, setSourceOrganizationId] = useState('');
  const [targetOrganizationId, setTargetOrganizationId] = useState('');
  const [targetOrganizationIds, setTargetOrganizationIds] = useState<string[]>([]);
  const [syndicationFilter, setSyndicationFilter] = useState('all');
  const [syndicationDirectionFilter, setSyndicationDirectionFilter] = useState('all');
  const [syndicationSourceFilter, setSyndicationSourceFilter] = useState('all');
  const [syndicationSyncFilter, setSyndicationSyncFilter] = useState('all');
  const [syndicationAgendaFilter, setSyndicationAgendaFilter] = useState('all');
  const [formId, setFormId] = useState('');
  const [formSourceOrganizationId, setFormSourceOrganizationId] = useState('');
  const [formTargetOrganizationId, setFormTargetOrganizationId] = useState('');
  const [formTargetOrganizationIds, setFormTargetOrganizationIds] = useState<string[]>([]);
  const [includeFormResponses, setIncludeFormResponses] = useState(false);
  const [formSyndicationFilter, setFormSyndicationFilter] = useState('all');
  const [rotatedTokenInfo, setRotatedTokenInfo] = useState<RotatedTokenInfo | null>(null);
  const [relationTokenDrafts, setRelationTokenDrafts] = useState<Record<string, string>>({});

  const { data: overview, isLoading: overviewLoading } = useQuery<OverviewPayload>({
    queryKey: queryKeys.federation.overview(),
    queryFn: () => api.get('/api/admin/federation/overview'),
  });

  const { data: networksResponse } = useQuery<{ success: boolean; data: OrganizationNetwork[] }>({
    queryKey: queryKeys.federation.networks(),
    queryFn: () => api.get('/api/admin/federation/networks'),
  });

  const { data: organizationsResponse } = useQuery<{ success: boolean; data: Organization[] }>({
    queryKey: queryKeys.federation.organizations(),
    queryFn: () => api.get('/api/admin/federation/organizations'),
  });

  const { data: relationsResponse } = useQuery<{ success: boolean; data: OrganizationRelation[] }>({
    queryKey: queryKeys.federation.relations(),
    queryFn: () => api.get('/api/admin/federation/relations'),
  });

  const syndicationQueryParams = {
    status: syndicationFilter,
    direction: syndicationDirectionFilter,
    sourceOrganizationId: syndicationSourceFilter,
    syncStatus: syndicationSyncFilter,
    includeInAgenda: syndicationAgendaFilter,
  };

  const { data: syndicationsResponse } = useQuery<{ success: boolean; data: Syndication[] }>({
    queryKey: queryKeys.federation.syndications(syndicationQueryParams),
    queryFn: () => api.get('/api/admin/federation/syndications', syndicationQueryParams),
  });

  const { data: eventsResponse } = useQuery<PaginatedResponse<EventItem>>({
    queryKey: queryKeys.events.list({ page: 1, limit: 100 }),
    queryFn: () => api.get('/api/admin/events', { page: 1, limit: 100 }),
  });

  const { data: formsResponse } = useQuery<{ success: boolean; data: FormItem[] }>({
    queryKey: queryKeys.forms.list({ status: 'all' }),
    queryFn: () => api.get('/api/admin/forms', { status: 'all' }),
  });

  const formSyndicationQueryParams = { status: formSyndicationFilter };
  const { data: formSyndicationsResponse } = useQuery<{ success: boolean; data: FormSyndication[] }>({
    queryKey: queryKeys.federation.formSyndications(formSyndicationQueryParams),
    queryFn: () => api.get('/api/admin/federation/forms/syndications', formSyndicationQueryParams),
  });

  const networks = useMemo(() => networksResponse?.data ?? [], [networksResponse]);
  const organizations = useMemo(() => organizationsResponse?.data ?? [], [organizationsResponse]);
  const relations = useMemo(() => relationsResponse?.data ?? [], [relationsResponse]);
  const syndications = useMemo(() => syndicationsResponse?.data ?? [], [syndicationsResponse]);
  const events = useMemo(() => eventsResponse?.data ?? [], [eventsResponse]);
  const forms = useMemo(() => formsResponse?.data ?? [], [formsResponse]);
  const formSyndications = useMemo(() => formSyndicationsResponse?.data ?? [], [formSyndicationsResponse]);
  const regions = useMemo(() => organizations.filter((org) => org.type === 'region'), [organizations]);
  const sections = useMemo(() => organizations.filter((org) => org.type === 'section'), [organizations]);
  const sourceSections = sections;

  const selectedEvent = useMemo(() => events.find((event) => event.id === eventId), [events, eventId]);
  const selectedForm = useMemo(() => forms.find((form) => form.id === formId), [forms, formId]);
  const selectedTargetsLabel = useMemo(() => targetOrganizationIds
    .map((id) => organizations.find((org) => org.id === id)?.name)
    .filter(Boolean)
    .join(', '), [targetOrganizationIds, organizations]);
  const selectedFormTargetsLabel = useMemo(() => formTargetOrganizationIds
    .map((id) => organizations.find((org) => org.id === id)?.name)
    .filter(Boolean)
    .join(', '), [formTargetOrganizationIds, organizations]);

  const invalidateFederation = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.federation.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.forms.all });
  };

  const createNetworkMutation = useMutation({
    mutationFn: () => api.post('/api/admin/federation/networks', newNetwork),
    onSuccess: () => {
      toast({ title: 'Réseau créé', description: 'Le réseau fédéré a été créé.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const createOrganizationMutation = useMutation({
    mutationFn: () => api.post('/api/admin/federation/organizations', {
      ...newOrganization,
      slug: newOrganization.slug || slugify(newOrganization.name),
      networkId: newOrganization.networkId || null,
      parentOrganizationId: newOrganization.parentOrganizationId || null,
      domain: newOrganization.domain || null,
      instanceUrl: newOrganization.instanceUrl || null,
    }),
    onSuccess: () => {
      toast({ title: 'Organisation créée', description: 'L’organisation a été ajoutée au graphe fédéré.' });
      setNewOrganization({ name: '', slug: '', type: 'section', networkId: '', parentOrganizationId: '', domain: '', instanceUrl: '' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const createRelationMutation = useMutation({
    mutationFn: () => api.post('/api/admin/federation/relations', {
      ...newRelation,
      federationToken: newRelation.federationToken || null,
      permissions: { events: true, syndication: true, interInstanceSync: Boolean(newRelation.federationToken), autoShareEventsToParent: true },
    }),
    onSuccess: () => {
      toast({ title: 'Lien créé', description: 'Le lien mère-fille / partenaire est actif.' });
      setNewRelation({ fromOrganizationId: '', toOrganizationId: '', relationType: 'region_section', federationToken: '', syncEnabled: true });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const proposeUpwardMutation = useMutation({
    mutationFn: () => api.post(`/api/admin/federation/events/${eventId}/propose-upward`, {
      sourceOrganizationId: sourceOrganizationId || selectedEvent?.organizationId,
      targetOrganizationId,
    }),
    onSuccess: () => {
      toast({ title: 'Événement proposé', description: 'La région peut maintenant accepter ou refuser cet événement.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const publishDownwardMutation = useMutation({
    mutationFn: () => api.post(`/api/admin/federation/events/${eventId}/publish-downward`, {
      sourceOrganizationId: sourceOrganizationId || selectedEvent?.organizationId,
      targetOrganizationIds,
      autoAccept: false,
    }),
    onSuccess: () => {
      toast({ title: 'Événement publié', description: 'Les sections ciblées peuvent maintenant l’agréger.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const updateSyndicationMutation = useMutation({
    mutationFn: ({ id, status, includeInAgenda }: { id: string; status: string; includeInAgenda?: boolean }) =>
      api.patch(`/api/admin/federation/syndications/${id}`, { status, includeInAgenda }),
    onSuccess: () => {
      toast({ title: 'Syndication mise à jour', description: 'Le statut fédéré a été enregistré.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const syncSyndicationMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/federation/syndications/${id}/sync`, {}),
    onSuccess: () => {
      toast({ title: 'Synchronisation relancée', description: 'Le statut de synchronisation a été mis à jour.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur sync', description: error.message, variant: 'destructive' }),
  });

  const rotateRelationTokenMutation = useMutation({
    mutationFn: (id: string) => api.post<{ data?: { tokenLength?: number; tokenFingerprint?: string | null; relation?: { id: string } } }>(`/api/admin/federation/relations/${id}/rotate-token`, { federationToken: relationTokenDrafts[id] }),
    onSuccess: (response: { data?: { tokenLength?: number; tokenFingerprint?: string | null; relation?: { id: string } } }) => {
      const relationId = response.data?.relation?.id;
      if (relationId) {
        setRotatedTokenInfo({ relationId, fingerprint: response.data?.tokenFingerprint, tokenLength: response.data?.tokenLength });
        setRelationTokenDrafts((current) => ({ ...current, [relationId]: '' }));
      }
      toast({ title: 'Jeton régénéré', description: `Fingerprint ${response.data?.tokenFingerprint ?? '—'} · longueur ${response.data?.tokenLength ?? '—'}. Le secret brut n’est pas affiché.` });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur rotation', description: error.message, variant: 'destructive' }),
  });

  const proposeFormUpwardMutation = useMutation({
    mutationFn: () => api.post(`/api/admin/federation/forms/${formId}/propose-upward`, {
      sourceOrganizationId: formSourceOrganizationId || selectedForm?.organizationId,
      targetOrganizationId: formTargetOrganizationId,
      includeResponses: includeFormResponses,
    }),
    onSuccess: () => {
      toast({ title: 'Formulaire proposé', description: 'La région peut maintenant accepter ou refuser ce formulaire.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const publishFormDownwardMutation = useMutation({
    mutationFn: () => api.post(`/api/admin/federation/forms/${formId}/publish-downward`, {
      sourceOrganizationId: formSourceOrganizationId || selectedForm?.organizationId,
      targetOrganizationIds: formTargetOrganizationIds,
      autoAccept: false,
      includeResponses: includeFormResponses,
    }),
    onSuccess: () => {
      toast({ title: 'Formulaire publié', description: 'Les sections ciblées peuvent maintenant le recevoir.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const updateFormSyndicationMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/admin/federation/forms/syndications/${id}`, { status }),
    onSuccess: () => {
      toast({ title: 'Syndication formulaire mise à jour', description: 'Le statut fédéré a été enregistré.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur', description: error.message, variant: 'destructive' }),
  });

  const syncFormSyndicationMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/federation/forms/syndications/${id}/sync`, {}),
    onSuccess: () => {
      toast({ title: 'Synchronisation formulaire relancée', description: 'Le statut de synchronisation a été mis à jour.' });
      invalidateFederation();
    },
    onError: (error: Error) => toast({ title: 'Erreur sync', description: error.message, variant: 'destructive' }),
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Network className="h-8 w-8" />
          Fédération
        </h1>
        <p className="text-muted-foreground mt-1">
          Gérez les réseaux, régions, sections et la redescente / agrégation d’événements entre organisations liées.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        {(
          [
            { label: 'Réseaux', value: overview?.data.counts.networks },
            { label: 'Organisations', value: overview?.data.counts.organizations },
            { label: 'Liens actifs', value: overview?.data.counts.relations },
            { label: 'Propositions sections', value: overview?.data.counts.pendingUpward },
            { label: 'Publications région', value: overview?.data.counts.pendingDownward },
            { label: 'Agenda fédéré', value: overview?.data.counts.agendaItems },
          ] satisfies Array<{ label: string; value: number | undefined }>
        ).map(({ label, value }) => (
          <Card key={label}>
            <CardHeader className="pb-2">
              <CardDescription>{label}</CardDescription>
              <CardTitle>{overviewLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : value ?? 0}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="organizations" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="organizations">Organisations</TabsTrigger>
          <TabsTrigger value="events">Flux événements</TabsTrigger>
          <TabsTrigger value="forms">Flux formulaires</TabsTrigger>
          <TabsTrigger value="syndications">Vue région / demandes</TabsTrigger>
        </TabsList>

        <FederationOrganizationsTab
          networks={networks}
          organizations={organizations}
          relations={relations}
          newNetwork={newNetwork}
          setNewNetwork={setNewNetwork}
          onCreateNetwork={() => createNetworkMutation.mutate()}
          isCreatingNetwork={createNetworkMutation.isPending}
          newOrganization={newOrganization}
          setNewOrganization={setNewOrganization}
          onCreateOrganization={() => createOrganizationMutation.mutate()}
          isCreatingOrganization={createOrganizationMutation.isPending}
          newRelation={newRelation}
          setNewRelation={setNewRelation}
          onCreateRelation={() => createRelationMutation.mutate()}
          isCreatingRelation={createRelationMutation.isPending}
          rotatedTokenInfo={rotatedTokenInfo}
          relationTokenDrafts={relationTokenDrafts}
          setRelationTokenDrafts={setRelationTokenDrafts}
          onRotateRelationToken={(id) => rotateRelationTokenMutation.mutate(id)}
          isRotatingToken={rotateRelationTokenMutation.isPending}
        />

        <FederationEventsTab
          organizations={organizations}
          regions={regions}
          sections={sections}
          events={events}
          eventId={eventId}
          setEventId={setEventId}
          sourceOrganizationId={sourceOrganizationId}
          setSourceOrganizationId={setSourceOrganizationId}
          selectedEvent={selectedEvent}
          targetOrganizationId={targetOrganizationId}
          setTargetOrganizationId={setTargetOrganizationId}
          targetOrganizationIds={targetOrganizationIds}
          setTargetOrganizationIds={setTargetOrganizationIds}
          selectedTargetsLabel={selectedTargetsLabel}
          onProposeUpward={() => proposeUpwardMutation.mutate()}
          isProposingUpward={proposeUpwardMutation.isPending}
          onPublishDownward={() => publishDownwardMutation.mutate()}
          isPublishingDownward={publishDownwardMutation.isPending}
        />

        <FederationFormsTab
          organizations={organizations}
          regions={regions}
          sections={sections}
          forms={forms}
          formId={formId}
          setFormId={setFormId}
          formSourceOrganizationId={formSourceOrganizationId}
          setFormSourceOrganizationId={setFormSourceOrganizationId}
          selectedForm={selectedForm}
          includeFormResponses={includeFormResponses}
          setIncludeFormResponses={setIncludeFormResponses}
          formTargetOrganizationId={formTargetOrganizationId}
          setFormTargetOrganizationId={setFormTargetOrganizationId}
          formTargetOrganizationIds={formTargetOrganizationIds}
          setFormTargetOrganizationIds={setFormTargetOrganizationIds}
          selectedFormTargetsLabel={selectedFormTargetsLabel}
          onProposeFormUpward={() => proposeFormUpwardMutation.mutate()}
          isProposingFormUpward={proposeFormUpwardMutation.isPending}
          onPublishFormDownward={() => publishFormDownwardMutation.mutate()}
          isPublishingFormDownward={publishFormDownwardMutation.isPending}
          formSyndications={formSyndications}
          formSyndicationFilter={formSyndicationFilter}
          setFormSyndicationFilter={setFormSyndicationFilter}
          onUpdateFormSyndication={(payload) => updateFormSyndicationMutation.mutate(payload)}
          onSyncFormSyndication={(id) => syncFormSyndicationMutation.mutate(id)}
          isSyncingFormSyndication={syncFormSyndicationMutation.isPending}
        />

        <FederationSyndicationsTab
          sourceSections={sourceSections}
          syndications={syndications}
          syndicationFilter={syndicationFilter}
          setSyndicationFilter={setSyndicationFilter}
          syndicationDirectionFilter={syndicationDirectionFilter}
          setSyndicationDirectionFilter={setSyndicationDirectionFilter}
          syndicationSourceFilter={syndicationSourceFilter}
          setSyndicationSourceFilter={setSyndicationSourceFilter}
          syndicationSyncFilter={syndicationSyncFilter}
          setSyndicationSyncFilter={setSyndicationSyncFilter}
          syndicationAgendaFilter={syndicationAgendaFilter}
          setSyndicationAgendaFilter={setSyndicationAgendaFilter}
          onUpdateSyndication={(payload) => updateSyndicationMutation.mutate(payload)}
          onSyncSyndication={(id) => syncSyndicationMutation.mutate(id)}
          isSyncingSyndication={syncSyndicationMutation.isPending}
        />
      </Tabs>
    </div>
  );
}
