'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import type { MemberTag, TagFormData } from './members-types';

export function useMembersTags() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tagsDialogOpen, setTagsDialogOpen] = useState(false);
  const [tagFormDialogOpen, setTagFormDialogOpen] = useState(false);
  const [tagAlertOpen, setTagAlertOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<MemberTag | null>(null);
  const [tagToDelete, setTagToDelete] = useState<MemberTag | null>(null);
  const [tagFormData, setTagFormData] = useState<TagFormData>({
    name: '',
    color: '#3b82f6',
    description: '',
  });
  const [tagFormErrors, setTagFormErrors] = useState<
    Partial<Record<keyof TagFormData, string | undefined>>
  >({});

  const { data: tags = [], isLoading: isLoadingTags } = useQuery({
    queryKey: queryKeys.members.tags.all,
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: MemberTag[] }>('/api/admin/tags');
      return response.data;
    },
    enabled: tagsDialogOpen,
  });

  const resetTagForm = () => {
    setTagFormData({
      name: '',
      color: '#3b82f6',
      description: '',
    });
    setTagFormErrors({});
  };

  const createTagMutation = useMutation({
    mutationFn: (payload: TagFormData) =>
      api.post('/api/admin/tags', {
        name: payload.name.trim(),
        color: payload.color,
        description: payload.description.trim() || undefined,
      }),
    onSuccess: () => {
      toast({
        title: 'Tag créé',
        description: 'Le tag a été créé avec succès',
      });
      void queryClient.refetchQueries({ queryKey: queryKeys.members.tags.all });
      resetTagForm();
      setTagFormDialogOpen(false);
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message || 'Erreur lors de la création du tag',
        variant: 'destructive',
      });
    },
  });

  const updateTagMutation = useMutation({
    mutationFn: (payload: { id: string; updates: Partial<TagFormData> }) =>
      api.patch(`/api/admin/tags/${payload.id}`, {
        name: payload.updates.name?.trim(),
        color: payload.updates.color,
        description: payload.updates.description?.trim() || undefined,
      }),
    onSuccess: () => {
      toast({
        title: 'Tag modifié',
        description: 'Le tag a été modifié avec succès',
      });
      void queryClient.refetchQueries({ queryKey: queryKeys.members.tags.all });
      resetTagForm();
      setEditingTag(null);
      setTagFormDialogOpen(false);
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message || 'Erreur lors de la modification du tag',
        variant: 'destructive',
      });
    },
  });

  const deleteTagMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/tags/${id}`),
    onSuccess: () => {
      toast({
        title: 'Tag supprimé',
        description: 'Le tag a été supprimé avec succès',
      });
      void queryClient.refetchQueries({ queryKey: queryKeys.members.tags.all });
      setTagToDelete(null);
      setTagAlertOpen(false);
    },
    onError: (mutationError: Error) => {
      toast({
        title: 'Erreur',
        description: mutationError.message || 'Erreur lors de la suppression du tag',
        variant: 'destructive',
      });
    },
  });

  const validateTagForm = (): boolean => {
    const newErrors: Partial<Record<keyof TagFormData, string | undefined>> = {};

    if (!tagFormData.name.trim()) {
      newErrors.name = 'Le nom du tag est requis';
    } else if (tagFormData.name.trim().length < 2) {
      newErrors.name = 'Le nom doit contenir au moins 2 caractères';
    } else if (tagFormData.name.trim().length > 50) {
      newErrors.name = 'Le nom ne peut pas dépasser 50 caractères';
    }

    const tagWithSameName = tags.some(
      (tag) =>
        tag.name.toLowerCase() === tagFormData.name.trim().toLowerCase() &&
        (!editingTag || tag.id !== editingTag.id),
    );
    if (tagWithSameName) {
      newErrors.name = 'Un tag avec ce nom existe déjà';
    }

    if (!tagFormData.color) {
      newErrors.color = 'La couleur est requise';
    }

    setTagFormErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleTagInputChange = (field: keyof TagFormData, value: string) => {
    setTagFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (tagFormErrors[field]) {
      setTagFormErrors((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }
  };

  const handleTagSubmit = () => {
    if (validateTagForm()) {
      if (editingTag) {
        updateTagMutation.mutate({
          id: editingTag.id,
          updates: tagFormData,
        });
      } else {
        createTagMutation.mutate(tagFormData);
      }
    }
  };

  const openCreateTagDialog = () => {
    setEditingTag(null);
    resetTagForm();
    setTagFormDialogOpen(true);
  };

  const openEditTagDialog = (tag: MemberTag) => {
    setEditingTag(tag);
    setTagFormData({
      name: tag.name,
      color: tag.color,
      description: tag.description || '',
    });
    setTagFormDialogOpen(true);
  };

  const openDeleteTagConfirm = (tag: MemberTag) => {
    setTagToDelete(tag);
    setTagAlertOpen(true);
  };

  const handleDeleteTag = () => {
    if (tagToDelete) {
      deleteTagMutation.mutate(tagToDelete.id);
    }
  };

  return {
    tagsDialogOpen,
    setTagsDialogOpen,
    tagFormDialogOpen,
    setTagFormDialogOpen,
    tagAlertOpen,
    setTagAlertOpen,
    editingTag,
    setEditingTag,
    tagToDelete,
    tagFormData,
    tagFormErrors,
    tags,
    isLoadingTags,
    resetTagForm,
    handleTagInputChange,
    handleTagSubmit,
    openCreateTagDialog,
    openEditTagDialog,
    openDeleteTagConfirm,
    handleDeleteTag,
    isSavingTag: createTagMutation.isPending || updateTagMutation.isPending,
    isDeletingTag: deleteTagMutation.isPending,
  };
}
