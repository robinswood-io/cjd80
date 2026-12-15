'use client';

import { use, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys } from '@/lib/api/client';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Loader2, Mail, Phone, Building2, Briefcase, UserCircle, Calendar, TrendingUp, Pencil, Trash2, UserCheck, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { MemberDetailDialogs } from './_components/MemberDetailDialogs';
import { MemberDetailTabs } from './_components/MemberDetailTabs';
import type {
  Activity,
  Administrator,
  InteractionFormState,
  MemberContact,
  MemberDetailsData,
  OwnershipHistory,
} from './_components/member-detail-types';

export default function MemberDetailPage({ params }: { params: Promise<{ email: string }> }) {
  const { email } = use(params);
  const decodedEmail = decodeURIComponent(email);
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [addInteractionOpen, setAddInteractionOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignTo, setAssignTo] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [interactionForm, setInteractionForm] = useState<InteractionFormState>(() => ({
    type: 'call',
    subject: '',
    date: new Date().toISOString().split('T')[0] ?? '',
    duration: '',
    description: '',
    notes: '',
  }));

  const detailsQuery = useQuery({
    queryKey: queryKeys.members.detail(decodedEmail),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: MemberDetailsData }>(
        `/api/admin/members/${encodeURIComponent(decodedEmail)}/details`
      );
      return response;
    },
  });

  const activitiesQuery = useQuery({
    queryKey: [...queryKeys.members.detail(decodedEmail), 'activities'],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: Activity[] }>(
        `/api/admin/members/${encodeURIComponent(decodedEmail)}/activities`
      );
      return response;
    },
  });

  const contactsQuery = useQuery({
    queryKey: [...queryKeys.members.detail(decodedEmail), 'contacts'],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: MemberContact[] }>(
        `/api/admin/members/${encodeURIComponent(decodedEmail)}/contacts`
      );
      return response;
    },
  });

  const createContactMutation = useMutation({
    mutationFn: (data: Omit<MemberContact, 'id' | 'memberEmail' | 'createdBy' | 'createdAt'>) =>
      api.post(`/api/admin/members/${encodeURIComponent(decodedEmail)}/contacts`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.members.detail(decodedEmail), 'contacts'] });
      toast({ title: 'Interaction ajoutée' });
      setAddInteractionOpen(false);
      setInteractionForm({
        type: 'call',
        subject: '',
        date: new Date().toISOString().split('T')[0] ?? '',
        duration: '',
        description: '',
        notes: '',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Erreur',
        description: error.message || "Impossible d'ajouter l'interaction",
        variant: 'destructive',
      });
    },
  });

  const deleteContactMutation = useMutation({
    mutationFn: (contactId: string) =>
      api.delete(`/api/admin/member-contacts/${contactId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.members.detail(decodedEmail), 'contacts'] });
      toast({ title: 'Interaction supprimée' });
    },
    onError: (error: Error) => {
      toast({
        title: 'Erreur',
        description: error.message || "Impossible de supprimer l'interaction",
        variant: 'destructive',
      });
    },
  });

  const ownershipHistoryQuery = useQuery({
    queryKey: [...queryKeys.members.detail(decodedEmail), 'ownership-history'],
    queryFn: () => api.get<{ success: boolean; data: OwnershipHistory[] }>(
      `/api/admin/members/${encodeURIComponent(decodedEmail)}/ownership-history`
    ),
  });

  const adminsQuery = useQuery({
    queryKey: queryKeys.admin.administrators.list(),
    queryFn: () => api.get<{ success: boolean; data: Administrator[] }>('/api/admin/administrators'),
    staleTime: 5 * 60 * 1000,
  });

  const assignMutation = useMutation({
    mutationFn: (data: { assignedTo: string; note?: string }) =>
      api.patch(`/api/admin/members/${encodeURIComponent(decodedEmail)}/assign`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.detail(decodedEmail) });
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.members.detail(decodedEmail), 'ownership-history'] });
      toast({ title: 'Responsable mis à jour' });
      setAssignDialogOpen(false);
      setAssignTo('');
      setAssignNote('');
    },
    onError: () => {
      toast({ title: 'Erreur', description: "Impossible de modifier le responsable", variant: 'destructive' });
    },
  });

  const details = detailsQuery.data?.data;
  const member = details?.member;
  const activities = activitiesQuery.data?.data || [];
  const contacts = contactsQuery.data?.data || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-success/10 text-success-dark">Actif</Badge>;
      case 'proposed':
        return <Badge className="bg-warning-light text-warning-dark">Prospect</Badge>;
      case 'inactive':
        return <Badge variant="outline">Inactif</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleSubmitInteraction = () => {
    if (!interactionForm.subject || !interactionForm.date || !interactionForm.description) {
      toast({
        title: 'Champs requis',
        description: 'Sujet, date et description sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    createContactMutation.mutate({
      type: interactionForm.type,
      subject: interactionForm.subject,
      date: interactionForm.date,
      description: interactionForm.description,
      ...(interactionForm.duration ? { duration: Number(interactionForm.duration) } : {}),
      ...(interactionForm.notes ? { notes: interactionForm.notes } : {}),
    });
  };

  const handleSubmitAssign = () => {
    if (!assignTo) {
      toast({
        title: 'Champ requis',
        description: 'Choisissez un responsable',
        variant: 'destructive',
      });
      return;
    }
    assignMutation.mutate({
      assignedTo: assignTo,
      ...(assignNote ? { note: assignNote } : {}),
    });
  };

  if (detailsQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <p className="text-muted-foreground">Membre non trouvé</p>
        <Button onClick={() => router.push('/admin/members')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour à la liste
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push('/admin/members')}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-3xl font-bold">
              {member.firstName} {member.lastName}
            </h1>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground ml-12">
            <Mail className="h-4 w-4" />
            {member.email}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/admin/members?edit=${encodeURIComponent(member.email)}`)}
            >
              <Pencil className="h-4 w-4 mr-2" />
              Modifier
            </Button>
            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              Supprimer
            </Button>
          </div>
          <div className="flex gap-2">
            {getStatusBadge(member.status)}
            {member.engagementScore !== undefined && (
              <Badge variant="outline" className="gap-1">
                <TrendingUp className="h-3 w-3" />
                Score: {member.engagementScore}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <Separator />

      {/* Informations principales */}
      <Card>
        <CardHeader>
          <CardTitle>Informations</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          {member.company && (
            <div className="flex items-center gap-2 text-sm">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Entreprise:</span>
              <span>{member.company}</span>
            </div>
          )}
          {member.phone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Téléphone:</span>
              <span>{member.phone}</span>
            </div>
          )}
          {member.role && (
            <div className="flex items-center gap-2 text-sm">
              <Briefcase className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Fonction:</span>
              <span>{member.role}</span>
            </div>
          )}
          {member.cjdRole && (
            <div className="flex items-center gap-2 text-sm">
              <UserCircle className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Rôle CJD:</span>
              <span>{member.cjdRole}</span>
            </div>
          )}
          {member.proposedBy && (
            <div className="flex items-center gap-2 text-sm">
              <UserCircle className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Proposé par:</span>
              <span>{member.proposedBy}</span>
            </div>
          )}
          {member.createdBy && (
            <div className="flex items-center gap-2 text-sm">
              <UserCircle className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Créé par:</span>
              <span>{member.createdBy}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <UserCheck className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">Responsable:</span>
            <span>{member.assignedTo ?? '—'}</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => {
                setAssignTo(member.assignedTo ?? '');
                setAssignDialogOpen(true);
              }}
            >
              <Pencil className="h-3 w-3 mr-1" />
              Changer
            </Button>
          </div>
          {member.createdAt && (
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Membre depuis:</span>
              <span>{new Date(member.createdAt).toLocaleDateString('fr-FR')}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {member.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{member.notes}</p>
          </CardContent>
        </Card>
      )}

      <MemberDetailTabs
        decodedEmail={decodedEmail}
        details={details}
        activities={activities}
        activitiesLoading={activitiesQuery.isLoading}
        contacts={contacts}
        contactsLoading={contactsQuery.isLoading}
        onOpenAddInteraction={() => setAddInteractionOpen(true)}
        onDeleteContact={(contactId) => deleteContactMutation.mutate(contactId)}
        isDeletingContact={deleteContactMutation.isPending}
        ownershipHistory={ownershipHistoryQuery.data?.data ?? []}
        ownershipLoading={ownershipHistoryQuery.isLoading}
        onOpenAssign={() => {
          setAssignTo(member.assignedTo ?? '');
          setAssignDialogOpen(true);
        }}
      />

      <MemberDetailDialogs
        addInteractionOpen={addInteractionOpen}
        setAddInteractionOpen={setAddInteractionOpen}
        interactionForm={interactionForm}
        setInteractionForm={setInteractionForm}
        onSubmitInteraction={handleSubmitInteraction}
        isSubmittingInteraction={createContactMutation.isPending}
        assignDialogOpen={assignDialogOpen}
        setAssignDialogOpen={setAssignDialogOpen}
        assignTo={assignTo}
        setAssignTo={setAssignTo}
        assignNote={assignNote}
        setAssignNote={setAssignNote}
        admins={adminsQuery.data?.data ?? []}
        onSubmitAssign={handleSubmitAssign}
        isSubmittingAssign={assignMutation.isPending}
      />
    </div>
  );
}
