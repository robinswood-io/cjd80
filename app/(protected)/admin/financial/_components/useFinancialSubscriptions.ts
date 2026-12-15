'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ApiResponse } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import {
  getTodayIso,
  type AssignFormState,
  type MemberSubscription,
  type SubscriptionFormState,
  type SubscriptionStats,
  type SubscriptionStatusFilter,
  type SubscriptionType,
  type SubscriptionTypesTab,
  type TypeFormState,
} from './financial-types';

function createInitialSubscriptionForm(): SubscriptionFormState {
  return {
    memberName: '',
    memberEmail: '',
    subscriptionType: 'adherent',
    amount: '',
    durationType: 'yearly',
    paymentDate: getTodayIso(),
    paymentMethod: 'bank_transfer',
    notes: '',
  };
}

function createInitialAssignForm(): AssignFormState {
  return {
    subscriptionTypeId: '',
    memberName: '',
    memberEmail: '',
    startDate: getTodayIso(),
    paymentMethod: 'bank_transfer',
    notes: '',
  };
}

export function useFinancialSubscriptions(selectedYear: number) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [showCreateSubscriptionModal, setShowCreateSubscriptionModal] = useState(false);
  const [showEditSubscriptionModal, setShowEditSubscriptionModal] = useState(false);
  const [showDeleteSubscriptionConfirmDialog, setShowDeleteSubscriptionConfirmDialog] =
    useState(false);
  const [selectedSubscription, setSelectedSubscription] = useState<MemberSubscription | null>(null);
  const [subscriptionStatusFilter, setSubscriptionStatusFilter] =
    useState<SubscriptionStatusFilter>('all');

  const [subscriptionTypesTab, setSubscriptionTypesTab] =
    useState<SubscriptionTypesTab>('members');
  const [showCreateTypeModal, setShowCreateTypeModal] = useState(false);
  const [showEditTypeModal, setShowEditTypeModal] = useState(false);
  const [showDeleteTypeConfirmDialog, setShowDeleteTypeConfirmDialog] = useState(false);
  const [selectedType, setSelectedType] = useState<SubscriptionType | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const [typeForm, setTypeForm] = useState<TypeFormState>({
    name: '',
    description: '',
    amount: '',
    durationType: 'yearly',
    isActive: true,
  });
  const [assignForm, setAssignForm] = useState<AssignFormState>(createInitialAssignForm);
  const [subscriptionForm, setSubscriptionForm] = useState<SubscriptionFormState>(
    createInitialSubscriptionForm,
  );
  const [editSubscriptionForm, setEditSubscriptionForm] = useState<SubscriptionFormState>(
    createInitialSubscriptionForm,
  );

  const { data: subscriptions, isLoading: loadingSubscriptions } = useQuery({
    queryKey: ['financial', 'subscriptions', selectedYear],
    queryFn: () =>
      api.get<MemberSubscription[]>('/api/admin/finance/subscriptions', { year: selectedYear }),
  });

  const { data: subscriptionStatsResponse } = useQuery({
    queryKey: ['financial', 'subscriptions', 'stats', selectedYear],
    queryFn: () =>
      api.get<ApiResponse<SubscriptionStats>>('/api/admin/finance/subscriptions/stats', {
        year: selectedYear,
      }),
  });

  const { data: subscriptionTypesResponse, isLoading: loadingTypes } = useQuery({
    queryKey: ['financial', 'subscription-types'],
    queryFn: () => api.get<ApiResponse<SubscriptionType[]>>('/api/admin/finance/subscription-types'),
  });

  const subscriptionsList =
    subscriptions && Array.isArray(subscriptions) ? subscriptions : [];
  const filteredSubscriptions = subscriptionsList.filter((sub) => {
    if (subscriptionStatusFilter === 'all') return true;
    return sub.status === subscriptionStatusFilter;
  });
  const subscriptionTypes = subscriptionTypesResponse?.data || [];
  const activeTypes = subscriptionTypes.filter((t) => t.isActive);

  const resetSubscriptionForm = () => setSubscriptionForm(createInitialSubscriptionForm());
  const resetEditSubscriptionForm = () =>
    setEditSubscriptionForm(createInitialSubscriptionForm());
  const resetTypeForm = () => {
    setTypeForm({
      name: '',
      description: '',
      amount: '',
      durationType: 'yearly',
      isActive: true,
    });
  };
  const resetAssignForm = () => setAssignForm(createInitialAssignForm());

  const createSubscriptionMutation = useMutation({
    mutationFn: (payload: {
      memberName: string;
      memberEmail: string;
      subscriptionType: string;
      amountInCents: number;
      durationType: string;
      paymentDate: string;
      paymentMethod: string;
      notes?: string;
    }) => api.post('/api/admin/finance/subscriptions', payload),
    onSuccess: () => {
      toast({
        title: 'Cotisation creee',
        description: 'La cotisation a ete enregistree avec succes',
      });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscriptions'] });
      setShowCreateSubscriptionModal(false);
      resetSubscriptionForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const updateSubscriptionMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      memberName: string;
      memberEmail: string;
      subscriptionType: string;
      amountInCents: number;
      durationType: string;
      paymentDate: string;
      paymentMethod: string;
      notes?: string;
    }) =>
      api.put(`/api/admin/finance/subscriptions/${payload.id}`, {
        memberName: payload.memberName,
        memberEmail: payload.memberEmail,
        subscriptionType: payload.subscriptionType,
        amountInCents: payload.amountInCents,
        durationType: payload.durationType,
        paymentDate: payload.paymentDate,
        paymentMethod: payload.paymentMethod,
        notes: payload.notes,
      }),
    onSuccess: () => {
      toast({
        title: 'Cotisation modifiee',
        description: 'La cotisation a ete mise a jour avec succes',
      });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscriptions'] });
      setShowEditSubscriptionModal(false);
      setSelectedSubscription(null);
      resetEditSubscriptionForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const deleteSubscriptionMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/subscriptions/${id}`),
    onSuccess: () => {
      toast({
        title: 'Cotisation supprimee',
        description: 'La cotisation a ete supprimee avec succes',
      });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscriptions'] });
      setShowDeleteSubscriptionConfirmDialog(false);
      setSelectedSubscription(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const createTypeMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      description?: string;
      amountInCents: number;
      durationType: string;
      isActive: boolean;
    }) => api.post('/api/admin/finance/subscription-types', payload),
    onSuccess: () => {
      toast({ title: 'Type créé', description: 'Le type de cotisation a été créé' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscription-types'] });
      setShowCreateTypeModal(false);
      resetTypeForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const updateTypeMutation = useMutation({
    mutationFn: (payload: { id: string } & Partial<SubscriptionType>) =>
      api.put(`/api/admin/finance/subscription-types/${payload.id}`, payload),
    onSuccess: () => {
      toast({ title: 'Type modifié' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscription-types'] });
      setShowEditTypeModal(false);
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const deleteTypeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/subscription-types/${id}`),
    onSuccess: () => {
      toast({ title: 'Type supprimé' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscription-types'] });
      setShowDeleteTypeConfirmDialog(false);
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const assignSubscriptionMutation = useMutation({
    mutationFn: (payload: AssignFormState) =>
      api.post('/api/admin/finance/subscriptions/assign', payload),
    onSuccess: () => {
      toast({
        title: 'Cotisation attribuée',
        description: 'La cotisation a été attribuée au membre',
      });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscriptions'] });
      setShowAssignModal(false);
      resetAssignForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const revokeSubscriptionMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/subscriptions/${id}/revoke`),
    onSuccess: () => {
      toast({ title: 'Cotisation révoquée' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscriptions'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const renewSubscriptionMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/finance/subscriptions/${id}/renew`, {}),
    onSuccess: () => {
      toast({ title: 'Cotisation renouvelée' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'subscriptions'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const handleCreateSubscription = () => {
    if (!subscriptionForm.memberName || !subscriptionForm.memberEmail || !subscriptionForm.amount) {
      toast({
        title: 'Erreur',
        description: "Le nom, l'email et le montant sont obligatoires",
        variant: 'destructive',
      });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(subscriptionForm.memberEmail)) {
      toast({ title: 'Erreur', description: "Format d'email invalide", variant: 'destructive' });
      return;
    }
    createSubscriptionMutation.mutate({
      memberName: subscriptionForm.memberName,
      memberEmail: subscriptionForm.memberEmail,
      subscriptionType: subscriptionForm.subscriptionType,
      amountInCents: Math.round(Number.parseFloat(subscriptionForm.amount) * 100),
      durationType: subscriptionForm.durationType,
      paymentDate: subscriptionForm.paymentDate,
      paymentMethod: subscriptionForm.paymentMethod,
      notes: subscriptionForm.notes,
    });
  };

  const handleSaveEditSubscription = () => {
    if (
      !editSubscriptionForm.memberName ||
      !editSubscriptionForm.memberEmail ||
      !editSubscriptionForm.amount ||
      !selectedSubscription
    ) {
      toast({
        title: 'Erreur',
        description: "Le nom, l'email et le montant sont obligatoires",
        variant: 'destructive',
      });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editSubscriptionForm.memberEmail)) {
      toast({ title: 'Erreur', description: "Format d'email invalide", variant: 'destructive' });
      return;
    }
    updateSubscriptionMutation.mutate({
      id: selectedSubscription.id,
      memberName: editSubscriptionForm.memberName,
      memberEmail: editSubscriptionForm.memberEmail,
      subscriptionType: editSubscriptionForm.subscriptionType,
      amountInCents: Math.round(Number.parseFloat(editSubscriptionForm.amount) * 100),
      durationType: editSubscriptionForm.durationType,
      paymentDate: editSubscriptionForm.paymentDate,
      paymentMethod: editSubscriptionForm.paymentMethod,
      notes: editSubscriptionForm.notes,
    });
  };

  const handleConfirmDeleteSubscription = () => {
    if (selectedSubscription) deleteSubscriptionMutation.mutate(selectedSubscription.id);
  };

  const handleCreateType = () => {
    if (!typeForm.name || !typeForm.amount) {
      toast({ title: 'Erreur', description: 'Nom et montant requis', variant: 'destructive' });
      return;
    }
    createTypeMutation.mutate({
      name: typeForm.name,
      ...(typeForm.description ? { description: typeForm.description } : {}),
      amountInCents: Math.round(Number.parseFloat(typeForm.amount) * 100),
      durationType: typeForm.durationType,
      isActive: typeForm.isActive,
    });
  };

  const handleEditType = (type: SubscriptionType) => {
    setSelectedType(type);
    setTypeForm({
      name: type.name,
      description: type.description || '',
      amount: (type.amountInCents / 100).toString(),
      durationType: type.durationType,
      isActive: type.isActive,
    });
    setShowEditTypeModal(true);
  };

  const handleSaveEditType = () => {
    if (!typeForm.name || !typeForm.amount || !selectedType) {
      toast({ title: 'Erreur', description: 'Nom et montant requis', variant: 'destructive' });
      return;
    }
    updateTypeMutation.mutate({
      id: selectedType.id,
      name: typeForm.name,
      ...(typeForm.description ? { description: typeForm.description } : {}),
      amountInCents: Math.round(Number.parseFloat(typeForm.amount) * 100),
      durationType: typeForm.durationType,
      isActive: typeForm.isActive,
    });
  };

  const handleAssign = () => {
    if (!assignForm.subscriptionTypeId || !assignForm.memberEmail || !assignForm.memberName) {
      toast({ title: 'Erreur', description: 'Champs requis manquants', variant: 'destructive' });
      return;
    }
    assignSubscriptionMutation.mutate(assignForm);
  };

  return {
    subscriptionsList,
    filteredSubscriptions,
    loadingSubscriptions,
    subscriptionStats: subscriptionStatsResponse?.data,
    subscriptionTypes,
    activeTypes,
    loadingTypes,
    subscriptionStatusFilter,
    setSubscriptionStatusFilter,
    subscriptionTypesTab,
    setSubscriptionTypesTab,
    showCreateSubscriptionModal,
    setShowCreateSubscriptionModal,
    showEditSubscriptionModal,
    setShowEditSubscriptionModal,
    showDeleteSubscriptionConfirmDialog,
    setShowDeleteSubscriptionConfirmDialog,
    selectedSubscription,
    setSelectedSubscription,
    showCreateTypeModal,
    setShowCreateTypeModal,
    showEditTypeModal,
    setShowEditTypeModal,
    showDeleteTypeConfirmDialog,
    setShowDeleteTypeConfirmDialog,
    selectedType,
    setSelectedType,
    showAssignModal,
    setShowAssignModal,
    typeForm,
    setTypeForm,
    resetTypeForm,
    assignForm,
    setAssignForm,
    resetAssignForm,
    subscriptionForm,
    setSubscriptionForm,
    editSubscriptionForm,
    setEditSubscriptionForm,
    resetEditSubscriptionForm,
    handleCreateSubscription,
    handleSaveEditSubscription,
    handleConfirmDeleteSubscription,
    handleCreateType,
    handleEditType,
    handleSaveEditType,
    handleAssign,
    onDeleteType: (id: string) => deleteTypeMutation.mutate(id),
    onRevokeSubscription: (id: string) => revokeSubscriptionMutation.mutate(id),
    onRenewSubscription: (id: string) => renewSubscriptionMutation.mutate(id),
    isCreatingSubscription: createSubscriptionMutation.isPending,
    isUpdatingSubscription: updateSubscriptionMutation.isPending,
    isDeletingSubscription: deleteSubscriptionMutation.isPending,
    isCreatingType: createTypeMutation.isPending,
    isUpdatingType: updateTypeMutation.isPending,
    isDeletingType: deleteTypeMutation.isPending,
    isAssigning: assignSubscriptionMutation.isPending,
  };
}
