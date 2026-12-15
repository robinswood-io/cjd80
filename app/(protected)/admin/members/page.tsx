'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys, type PaginatedResponse } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Plus, Download, BarChart3, Tag, UserSearch } from 'lucide-react';
import Link from 'next/link';
import { AddMemberDialog } from './add-member-dialog';
import { MemberDetailsSheet } from './member-details-sheet';
import { EditMemberDialog } from './_components/EditMemberDialog';
import { MembersBulkControls } from './_components/MembersBulkControls';
import { MembersTableCard } from './_components/MembersTableCard';
import { MembersTagsDialogs } from './_components/MembersTagsDialogs';
import { exportToCSV } from './_components/members-export';
import { useMembersTags } from './_components/useMembersTags';
import {
  buildEditMemberPayload,
  getUnifiedStatus,
  type AdminOption,
  type EditMemberFormData,
  type Member,
  type SubscriptionTypeOption,
} from './_components/members-types';

export { exportToCSV };

/**
 * Page Gestion Membres CRM
 * CRUD complet sur les membres avec pagination, recherche, vue kanban et opérations en masse
 */
export default function AdminMembersPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState<Set<string>>(new Set(['all']));
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [assignedToFilter, setAssignedToFilter] = useState<string>('all');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);
  const [detailsEmail, setDetailsEmail] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<EditMemberFormData>({
    firstName: '',
    lastName: '',
    company: '',
    phone: '',
    role: '',
    cjdRole: '',
    notes: '',
  });

  const tagsCtrl = useMembersTags();

  // Feature 2 - Vue Kanban
  const [viewMode] = useState<'list' | 'kanban'>('list');

  // Feature 8 - Sélection multiple
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [bulkSubscriptionOpen, setBulkSubscriptionOpen] = useState(false);
  const [bulkSubTypeId, setBulkSubTypeId] = useState('');
  const [bulkSubStartDate, setBulkSubStartDate] = useState(() => new Date().toISOString().split('T')[0] ?? '');
  const [bulkSubPayment, setBulkSubPayment] = useState('');

  // Query admins pour le filtre responsable
  const { data: adminsForFilter } = useQuery({
    queryKey: ['administrators'],
    queryFn: () => api.get<{ success: boolean; data: AdminOption[] }>('/api/admin/administrators'),
    staleTime: 5 * 60 * 1000,
  });
  const adminsList = adminsForFilter?.data ?? [];

  // Query pour lister les membres (vue liste avec pagination) — exclut les prospects
  const { data: membersResponse, isLoading, error: membersError } = useQuery({
    queryKey: queryKeys.members.list({ page, limit: 20, search: search || undefined, department: departmentFilter !== 'all' ? departmentFilter : undefined, assignedTo: assignedToFilter !== 'all' ? assignedToFilter : undefined }),
    queryFn: () => api.get<PaginatedResponse<Member>>('/api/admin/members', {
      page,
      limit: 20,
      excludeProspects: true,
      search: search || undefined,
      department: departmentFilter !== 'all' ? departmentFilter : undefined,
      assignedTo: assignedToFilter !== 'all' ? assignedToFilter : undefined,
    }),
  });

  // Query types de cotisation (pour l'assignation en masse)
  const { data: subscriptionTypesData } = useQuery({
    queryKey: ['subscription-types'],
    queryFn: () => api.get<{ success: boolean; data: SubscriptionTypeOption[] }>(
      '/api/admin/finance/subscription-types',
    ),
    staleTime: 300_000,
  });
  const subscriptionTypesList = subscriptionTypesData?.data ?? [];

  // Query kanban bornée; le serveur retourne un curseur pour les pages suivantes
  const { data: _kanbanData } = useQuery({
    queryKey: queryKeys.members.list({ page: 1, limit: 60, kanban: true }),
    queryFn: () => api.get<PaginatedResponse<Member>>('/api/admin/members', {
      page: 1,
      limit: 60,
      projection: 'kanban',
      excludeProspects: true,
    }),
    enabled: viewMode === 'kanban',
  });

  // Mutation pour mettre à jour un membre
  const updateMutation = useMutation({
    mutationFn: (memberEmail: string) =>
      api.patch(`/api/admin/members/${encodeURIComponent(memberEmail)}`, buildEditMemberPayload(editFormData)),
    onSuccess: () => {
      toast({
        title: 'Membre modifié',
        description: 'Le membre a été modifié avec succès',
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      setEditDialogOpen(false);
      setSelectedMember(null);
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message,
        variant: 'destructive',
      });
    },
  });

  // Mutation pour supprimer un membre
  const deleteMutation = useMutation({
    mutationFn: (memberEmail: string) => api.delete(`/api/admin/members/${encodeURIComponent(memberEmail)}`),
    onSuccess: () => {
      toast({
        title: 'Membre supprimé',
        description: 'Le membre a été supprimé avec succès',
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message,
        variant: 'destructive',
      });
    },
  });

  const handleOpenEditDialog = useCallback((member: Member) => {
    setSelectedMember(member);
    setEditFormData({
      firstName: member.firstName,
      lastName: member.lastName,
      company: member.company || '',
      phone: member.phone || '',
      role: member.role || '',
      cjdRole: member.cjdRole || '',
      notes: member.notes || '',
    });
    setEditDialogOpen(true);
  }, []);

  const handleCloseEditDialog = () => {
    setEditDialogOpen(false);
    setSelectedMember(null);
  };

  const handleEditFormChange = (field: keyof EditMemberFormData, value: string) => {
    setEditFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSaveEdit = () => {
    if (!selectedMember) return;

    if (!editFormData.firstName.trim() || !editFormData.lastName.trim()) {
      toast({
        title: 'Erreur',
        description: 'Le prénom et le nom sont obligatoires',
        variant: 'destructive',
      });
      return;
    }

    updateMutation.mutate(selectedMember.email);
  };

  const handleDelete = (email: string) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer ce membre ?')) {
      deleteMutation.mutate(email);
    }
  };

  const handleExportCSV = () => {
    if (!filteredMembers || filteredMembers.length === 0) {
      toast({
        title: 'Aucun membre à exporter',
        description: 'Aucun membre ne correspond aux filtres actuels',
        variant: 'destructive',
      });
      return;
    }

    exportToCSV(filteredMembers);
    toast({
      title: 'Export CSV réussi',
      description: `${filteredMembers.length} membre(s) exporté(s)`,
    });
  };

  // Mutation pour convertir un prospect en membre actif
  const convertToActiveMutation = useMutation({
    mutationFn: (memberEmail: string) =>
      api.patch(`/api/admin/members/${encodeURIComponent(memberEmail)}`, { status: 'active' }),
    onSuccess: () => {
      toast({
        title: 'Prospect converti',
        description: 'Le prospect a été converti en membre actif',
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message,
        variant: 'destructive',
      });
    },
  });

  // Membres uniquement (les prospects sont exclus côté serveur via excludeProspects=true)
  const membersOnly = useMemo(() => membersResponse?.data ?? [], [membersResponse]);

  useEffect(() => {
    const editEmail = searchParams.get('edit');
    if (!editEmail) return undefined;

    let cancelled = false;
    const openMemberEditDialog = async () => {
      try {
        const targetMember = membersOnly.find((member) => member.email === editEmail)
          ?? (await api.get<{ success: boolean; data: Member }>(`/api/admin/members/${encodeURIComponent(editEmail)}`)).data;
        if (cancelled || !targetMember) return;
        handleOpenEditDialog(targetMember);
      } catch (editError) {
        if (!cancelled) {
          toast({
            title: 'Membre introuvable',
            description: editError instanceof Error ? editError.message : 'Impossible d’ouvrir la fiche membre en édition',
            variant: 'destructive',
          });
        }
      } finally {
        if (!cancelled) router.replace('/admin/members');
      }
    };

    void openMemberEditDialog();
    return () => {
      cancelled = true;
    };
  }, [searchParams, membersOnly, router, toast, handleOpenEditDialog]);

  // Filtrés les membres selon les statuts sélectionnés
  const filteredMembers = membersOnly.filter(member => {
    if (statusFilters.has('all')) return true;
    const unifiedStatus = getUnifiedStatus(member);
    return statusFilters.has(unifiedStatus);
  });

  // Feature 8 — Sélection multiple
  const allFilteredEmails = filteredMembers?.map(m => m.email) ?? [];
  const allSelected = allFilteredEmails.length > 0 && allFilteredEmails.every(e => selectedEmails.includes(e));
  const someSelected = allFilteredEmails.some(e => selectedEmails.includes(e));

  const toggleSelectAll = (checked: boolean | 'indeterminate') => {
    if (checked === true) {
      setSelectedEmails(prev => {
        const newEmails = new Set(prev);
        allFilteredEmails.forEach(e => newEmails.add(e));
        return Array.from(newEmails);
      });
    } else {
      setSelectedEmails(prev => prev.filter(e => !allFilteredEmails.includes(e)));
    }
  };

  const toggleSelect = (email: string) => {
    setSelectedEmails(prev =>
      prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]
    );
  };

  const handleBulkStatus = async (status: string) => {
    try {
      await api.patch<{ success: boolean; updated: number }>('/api/admin/members/bulk-status', {
        emails: selectedEmails,
        status,
      });
      toast({
        title: 'Statuts mis à jour',
        description: `${selectedEmails.length} membre(s) mis à jour avec le statut "${status}"`,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      setSelectedEmails([]);
    } catch (err) {
      toast({
        title: 'Erreur',
        description: err instanceof Error ? err.message : 'Erreur lors de la mise à jour en masse',
        variant: 'destructive',
      });
    }
  };

  const handleBulkExport = () => {
    const allMembers = membersResponse?.data ?? [];
    const membersToExport = allMembers.filter(m => selectedEmails.includes(m.email));
    if (membersToExport.length === 0) return;
    exportToCSV(membersToExport);
    toast({
      title: 'Export CSV réussi',
      description: `${membersToExport.length} membre(s) exporté(s)`,
    });
  };

  const handleBulkDelete = async () => {
    try {
      await api.post<{ success: boolean; deleted: number }>('/api/admin/members/bulk-delete', { emails: selectedEmails });
      toast({
        title: 'Membres supprimés',
        description: `${selectedEmails.length} membre(s) supprimé(s)`,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      setSelectedEmails([]);
      setBulkDeleteConfirmOpen(false);
    } catch (err) {
      toast({
        title: 'Erreur',
        description: err instanceof Error ? err.message : 'Erreur lors de la suppression',
        variant: 'destructive',
      });
    }
  };

  const handleBulkSubscription = async () => {
    if (!bulkSubTypeId) return;
    try {
      await api.post<{ success: boolean; assigned: number }>('/api/admin/members/bulk-subscription', {
        emails: selectedEmails,
        subscriptionTypeId: bulkSubTypeId,
        startDate: bulkSubStartDate,
        paymentMethod: bulkSubPayment || undefined,
      });
      toast({
        title: 'Cotisations assignées',
        description: `${selectedEmails.length} membre(s) mis à jour`,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      setSelectedEmails([]);
      setBulkSubscriptionOpen(false);
      setBulkSubTypeId('');
    } catch (err) {
      toast({
        title: 'Erreur',
        description: err instanceof Error ? err.message : "Erreur lors de l'assignation",
        variant: 'destructive',
      });
    }
  };

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      toast({
        title: 'Email copié',
        description: `${email} a été copié dans le presse-papier`,
      });
    } catch {
      toast({
        title: 'Erreur',
        description: "Impossible de copier l'email",
        variant: 'destructive',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (membersError) {
    return (
      <div className="container py-8">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Erreur</CardTitle>
            <CardDescription>Impossible de charger les membres</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{membersError.message}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Membres</h1>
          <p className="text-muted-foreground">
            Gestion des membres actifs de l&apos;association
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/members/stats">
            <Button variant="outline">
              <BarChart3 className="h-4 w-4 mr-2" />
              Statistiques
            </Button>
          </Link>
          <Button variant="outline" onClick={() => tagsCtrl.setTagsDialogOpen(true)}>
            <Tag className="h-4 w-4 mr-2" />
            Gérer les tags
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-2" />
            Exporter CSV
          </Button>
          <Button onClick={() => setAddDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Ajouter un membre
          </Button>
        </div>
      </div>

      {/* Bandeau Prospects */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-lg border border-info bg-info-light text-info-dark text-sm">
        <UserSearch className="h-4 w-4 flex-shrink-0" />
        <span>Le suivi des prospects et du pipeline CRM est disponible dans</span>
        <Link href="/admin/prospects" className="font-semibold underline underline-offset-2 hover:text-info-dark">
          Pipeline CRM →
        </Link>
      </div>

      <MembersTableCard
        membersOnly={membersOnly}
        filteredMembers={filteredMembers}
        total={membersResponse?.total ?? 0}
        limit={membersResponse?.limit ?? 20}
        page={page}
        setPage={setPage}
        statusFilters={statusFilters}
        setStatusFilters={setStatusFilters}
        search={search}
        setSearch={setSearch}
        departmentFilter={departmentFilter}
        setDepartmentFilter={setDepartmentFilter}
        assignedToFilter={assignedToFilter}
        setAssignedToFilter={setAssignedToFilter}
        adminsList={adminsList}
        selectedEmails={selectedEmails}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleSelectAll={toggleSelectAll}
        onToggleSelect={toggleSelect}
        onSelectMemberDetails={(email) => {
          setDetailsEmail(email);
          setDetailsSheetOpen(true);
        }}
        onCopyEmail={handleCopyEmail}
        onConvertToActive={(email) => convertToActiveMutation.mutate(email)}
        isConvertingToActive={convertToActiveMutation.isPending}
      />

      <MembersBulkControls
        selectedEmails={selectedEmails}
        onClearSelection={() => setSelectedEmails([])}
        onBulkStatus={handleBulkStatus}
        onBulkExport={handleBulkExport}
        bulkDeleteConfirmOpen={bulkDeleteConfirmOpen}
        setBulkDeleteConfirmOpen={setBulkDeleteConfirmOpen}
        onBulkDelete={handleBulkDelete}
        bulkSubscriptionOpen={bulkSubscriptionOpen}
        setBulkSubscriptionOpen={setBulkSubscriptionOpen}
        bulkSubTypeId={bulkSubTypeId}
        setBulkSubTypeId={setBulkSubTypeId}
        bulkSubStartDate={bulkSubStartDate}
        setBulkSubStartDate={setBulkSubStartDate}
        bulkSubPayment={bulkSubPayment}
        setBulkSubPayment={setBulkSubPayment}
        subscriptionTypesList={subscriptionTypesList}
        onBulkSubscription={handleBulkSubscription}
      />

      <AddMemberDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />

      <EditMemberDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        selectedMember={selectedMember}
        editFormData={editFormData}
        onFormChange={handleEditFormChange}
        onClose={handleCloseEditDialog}
        onSave={handleSaveEdit}
        isSaving={updateMutation.isPending}
      />

      <MemberDetailsSheet
        email={detailsEmail}
        open={detailsSheetOpen}
        onClose={() => {
          setDetailsSheetOpen(false);
          setDetailsEmail(null);
        }}
        onEdit={(member: Member) => {
          handleOpenEditDialog(member);
          setDetailsSheetOpen(false);
        }}
        onDelete={(memberEmail: string) => {
          handleDelete(memberEmail);
          setDetailsSheetOpen(false);
        }}
        onConvertToActive={(memberEmail: string) => {
          convertToActiveMutation.mutate(memberEmail);
        }}
        isConvertingToActive={convertToActiveMutation.isPending}
        isDeletingMember={deleteMutation.isPending}
      />

      <MembersTagsDialogs
        tagsDialogOpen={tagsCtrl.tagsDialogOpen}
        setTagsDialogOpen={tagsCtrl.setTagsDialogOpen}
        tags={tagsCtrl.tags}
        isLoadingTags={tagsCtrl.isLoadingTags}
        onOpenCreateTag={tagsCtrl.openCreateTagDialog}
        onOpenEditTag={tagsCtrl.openEditTagDialog}
        onOpenDeleteTag={tagsCtrl.openDeleteTagConfirm}
        tagFormDialogOpen={tagsCtrl.tagFormDialogOpen}
        setTagFormDialogOpen={tagsCtrl.setTagFormDialogOpen}
        editingTag={tagsCtrl.editingTag}
        tagFormData={tagsCtrl.tagFormData}
        tagFormErrors={tagsCtrl.tagFormErrors}
        onTagInputChange={tagsCtrl.handleTagInputChange}
        onResetTagForm={tagsCtrl.resetTagForm}
        onClearEditingTag={() => tagsCtrl.setEditingTag(null)}
        onSubmitTag={tagsCtrl.handleTagSubmit}
        isSavingTag={tagsCtrl.isSavingTag}
        tagAlertOpen={tagsCtrl.tagAlertOpen}
        setTagAlertOpen={tagsCtrl.setTagAlertOpen}
        tagToDelete={tagsCtrl.tagToDelete}
        onConfirmDeleteTag={tagsCtrl.handleDeleteTag}
        isDeletingTag={tagsCtrl.isDeletingTag}
      />
    </div>
  );
}
