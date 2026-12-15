'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, CopyPlus, ExternalLink, FileQuestion, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { api, queryKeys, type ApiResponse } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormDetailTabs } from './_components/FormDetailTabs';
import { FormEditorDialog } from './_components/FormEditorDialog';
import {
  defaultQuestionForType,
  emptyForm,
  formTemplates,
  statusLabel,
  statusVariant,
  toFormStatusFilter,
  validateEditableForm,
  type EditableForm,
  type FormDialogMode,
  type FormStatusFilter,
  type QuestionType,
  type ResponsesPayload,
  type StatsPayload,
  type SurveyFormDetail,
  type SurveyFormSummary,
  type SurveyQuestion,
} from './_components/forms-types';

export const dynamic = 'force-dynamic';

export default function AdminFormsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<FormStatusFilter>('all');
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formDialogMode, setFormDialogMode] = useState<FormDialogMode>('create');
  const [editingForm, setEditingForm] = useState<EditableForm>({ ...emptyForm, questions: [...emptyForm.questions] });
  const [selectedTemplate, setSelectedTemplate] = useState<string>('blank');

  const formsQuery = useQuery<ApiResponse<SurveyFormSummary[]>>({
    queryKey: queryKeys.forms.list({ status: statusFilter }),
    queryFn: () => api.get('/api/admin/forms', statusFilter === 'all' ? {} : { status: statusFilter }),
  });

  const forms = useMemo(() => formsQuery.data?.data ?? [], [formsQuery.data]);
  const activeFormId = selectedFormId ?? forms[0]?.id ?? null;

  const formQuery = useQuery<ApiResponse<SurveyFormDetail>>({
    queryKey: activeFormId ? queryKeys.forms.detail(activeFormId) : ['forms', 'detail', 'empty'],
    queryFn: () => api.get(`/api/admin/forms/${activeFormId}`),
    enabled: Boolean(activeFormId),
  });

  const responsesQuery = useQuery<ApiResponse<ResponsesPayload>>({
    queryKey: activeFormId ? queryKeys.forms.responses(activeFormId) : ['forms', 'responses', 'empty'],
    queryFn: () => api.get(`/api/admin/forms/${activeFormId}/responses`),
    enabled: Boolean(activeFormId),
  });

  const statsQuery = useQuery<ApiResponse<StatsPayload>>({
    queryKey: activeFormId ? queryKeys.forms.stats(activeFormId) : ['forms', 'stats', 'empty'],
    queryFn: () => api.get(`/api/admin/forms/${activeFormId}/stats`),
    enabled: Boolean(activeFormId),
  });

  const selectedForm = formQuery.data?.data ?? null;
  const responses = responsesQuery.data?.data;
  const stats = statsQuery.data?.data;

  const publicUrl = useMemo(() => {
    if (!selectedForm) return '';
    if (typeof window === 'undefined') return selectedForm.publicUrl;
    return `${window.location.origin}${selectedForm.publicUrl}`;
  }, [selectedForm]);

  const isEditingForm = formDialogMode === 'edit';
  const existingFormSlugs = useMemo(() => forms
    .filter((form) => !(isEditingForm && selectedForm && form.id === selectedForm.id))
    .map((form) => form.slug), [forms, isEditingForm, selectedForm]);
  const formValidation = useMemo(() => validateEditableForm(editingForm, existingFormSlugs), [editingForm, existingFormSlugs]);
  const requiredQuestionCount = editingForm.questions.filter((question) => question.required).length;
  const draftPublicUrl = useMemo(() => {
    const path = `/forms/${editingForm.slug || 'mon-formulaire'}`;
    if (typeof window === 'undefined') return path;
    return `${window.location.origin}${path}`;
  }, [editingForm.slug]);

  const invalidateForms = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.forms.all });
  };

  const createMutation = useMutation({
    mutationFn: () => api.post<ApiResponse<SurveyFormDetail>>('/api/admin/forms', editingForm),
    onSuccess: async (response) => {
      toast({ title: 'Formulaire créé', description: 'Vous pouvez maintenant le publier ou partager son lien.' });
      setIsDialogOpen(false);
      setSelectedFormId(response.data.id);
      await invalidateForms();
    },
    onError: (error) => {
      toast({ title: 'Erreur', description: error instanceof Error ? error.message : 'Création impossible', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => api.put<ApiResponse<SurveyFormDetail>>(`/api/admin/forms/${activeFormId}`, editingForm),
    onSuccess: async () => {
      toast({ title: 'Formulaire mis à jour' });
      setIsDialogOpen(false);
      await invalidateForms();
    },
    onError: (error) => {
      toast({ title: 'Erreur', description: error instanceof Error ? error.message : 'Mise à jour impossible', variant: 'destructive' });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (formId: string) => api.post<ApiResponse<SurveyFormDetail>>(`/api/admin/forms/${formId}/duplicate`),
    onSuccess: async (response) => {
      toast({ title: 'Formulaire dupliqué', description: 'La copie est créée en brouillon.' });
      setSelectedFormId(response.data.id);
      await invalidateForms();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (formId: string) => api.delete(`/api/admin/forms/${formId}`),
    onSuccess: async () => {
      toast({ title: 'Formulaire supprimé' });
      setSelectedFormId(null);
      await invalidateForms();
    },
  });

  const deleteResponseMutation = useMutation({
    mutationFn: (responseId: string) => api.delete(`/api/admin/forms/${activeFormId}/responses/${responseId}`),
    onSuccess: async () => {
      toast({ title: 'Réponse supprimée' });
      if (activeFormId) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.forms.responses(activeFormId) });
        await queryClient.invalidateQueries({ queryKey: queryKeys.forms.stats(activeFormId) });
        await queryClient.invalidateQueries({ queryKey: queryKeys.forms.detail(activeFormId) });
      }
      await invalidateForms();
    },
  });

  const cloneEditableForm = (form: EditableForm): EditableForm => ({
    ...form,
    questions: form.questions.map((question) => ({ ...question, options: [...(question.options ?? [])] })),
  });

  const openCreateDialog = () => {
    setFormDialogMode('create');
    setSelectedTemplate('blank');
    setEditingForm(cloneEditableForm(emptyForm));
    setIsDialogOpen(true);
  };

  const applyTemplate = (templateKey: string) => {
    if (templateKey === 'blank') {
      setSelectedTemplate('blank');
      setEditingForm(cloneEditableForm(emptyForm));
      return;
    }

    const template = formTemplates[templateKey];
    if (!template) return;
    setSelectedTemplate(templateKey);
    setEditingForm(cloneEditableForm(template.form));
  };

  const openEditDialog = () => {
    if (!selectedForm) return;
    setFormDialogMode('edit');
    setSelectedTemplate('blank');
    setEditingForm({
      title: selectedForm.title,
      slug: selectedForm.slug,
      description: selectedForm.description ?? '',
      status: selectedForm.status,
      version: selectedForm.version,
      collectRespondentInfo: selectedForm.collectRespondentInfo,
      allowMultipleSubmissions: selectedForm.allowMultipleSubmissions,
      successMessage: selectedForm.successMessage ?? '',
      expiresAt: selectedForm.expiresAt ?? null,
      requireConsent: selectedForm.requireConsent,
      consentText: selectedForm.consentText ?? '',
      retentionDays: selectedForm.retentionDays ?? null,
      questions: selectedForm.questions.map((question, index) => ({
        ...question,
        options: Array.isArray(question.options) ? question.options : [],
        orderIndex: question.orderIndex ?? index,
      })),
    });
    setIsDialogOpen(true);
  };

  const updateQuestion = (index: number, patch: Partial<SurveyQuestion>) => {
    setEditingForm((current) => ({
      ...current,
      questions: current.questions.map((question, questionIndex) => questionIndex === index ? { ...question, ...patch } : question),
    }));
  };

  const addQuestion = (type: QuestionType = 'text') => {
    setEditingForm((current) => ({
      ...current,
      questions: [...current.questions, defaultQuestionForType(type, current.questions.length)],
    }));
  };

  const removeQuestion = (index: number) => {
    if (!window.confirm('Supprimer cette question ? Les réponses déjà collectées restent conservées grâce au snapshot, mais la question disparaîtra du formulaire courant.')) return;
    setEditingForm((current) => ({
      ...current,
      questions: current.questions.filter((_, questionIndex) => questionIndex !== index).map((question, orderIndex) => ({ ...question, orderIndex })),
    }));
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setEditingForm((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.questions.length) return current;
      const questions = [...current.questions];
      const currentItem = questions[index];
      const targetItem = questions[nextIndex];
      if (!currentItem || !targetItem) return current;
      questions[index] = targetItem;
      questions[nextIndex] = currentItem;
      return { ...current, questions: questions.map((question, orderIndex) => ({ ...question, orderIndex })) };
    });
  };

  const deleteSelectedForm = () => {
    if (!selectedForm) return;
    if (!window.confirm(`Supprimer définitivement le formulaire « ${selectedForm.title} » et ses réponses ?`)) return;
    deleteMutation.mutate(selectedForm.id);
  };

  const deleteResponse = (responseId: string) => {
    if (!window.confirm('Supprimer définitivement cette réponse ?')) return;
    deleteResponseMutation.mutate(responseId);
  };

  const copyPublicUrl = async () => {
    if (!publicUrl) return;
    await navigator.clipboard.writeText(publicUrl);
    toast({ title: 'Lien copié', description: publicUrl });
  };

  const downloadCsv = () => {
    if (!activeFormId) return;
    window.open(`/api/admin/forms/${activeFormId}/responses.csv`, '_blank');
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const submitEditingForm = () => {
    if (formValidation.errors.length > 0) {
      toast({
        title: 'Formulaire incomplet',
        description: formValidation.errors[0],
        variant: 'destructive',
      });
      return;
    }

    if (isEditingForm) updateMutation.mutate();
    else createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <FileQuestion className="h-8 w-8 text-primary" />
            Formulaires & sondages
          </h1>
          <p className="text-muted-foreground">
            Créez des questionnaires publics, collectez des réponses structurées et visualisez les résultats.
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" /> Nouveau formulaire
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Formulaires</CardTitle>
                <CardDescription>{forms.length} formulaire(s)</CardDescription>
              </div>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(toFormStatusFilter(value))}>
                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="draft">Brouillons</SelectItem>
                  <SelectItem value="published">Publiés</SelectItem>
                  <SelectItem value="closed">Fermés</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {formsQuery.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</div>
            ) : forms.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun formulaire pour ce filtre.</p>
            ) : forms.map((form) => (
              <button
                type="button"
                key={form.id}
                onClick={() => setSelectedFormId(form.id)}
                className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted ${activeFormId === form.id ? 'border-primary bg-primary/5' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium line-clamp-2">{form.title}</div>
                  <Badge variant={statusVariant(form.status)}>{statusLabel(form.status)}</Badge>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {form.questionCount} question(s) · {form.responseCount} réponse(s)
                </div>
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {!activeFormId ? (
            <Card>
              <CardContent className="p-10 text-center text-muted-foreground">
                Créez un premier formulaire pour commencer.
              </CardContent>
            </Card>
          ) : formQuery.isLoading || !selectedForm ? (
            <Card><CardContent className="p-10"><Loader2 className="h-5 w-5 animate-spin" /></CardContent></Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle>{selectedForm.title}</CardTitle>
                        <Badge variant={statusVariant(selectedForm.status)}>{statusLabel(selectedForm.status)}</Badge>
                      </div>
                      <CardDescription>{selectedForm.description || 'Aucune description'}</CardDescription>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                        <span>{selectedForm.questions.length} question(s)</span>
                        <span>·</span>
                        <span>{selectedForm.responseCount} réponse(s)</span>
                        <span>·</span>
                        <span>Version {selectedForm.version}</span>
                        <span>·</span>
                        <span>Slug: {selectedForm.slug}</span>
                        {selectedForm.expiresAt && <><span>·</span><span>Expire le {new Date(selectedForm.expiresAt).toLocaleString('fr-FR')}</span></>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => void copyPublicUrl()} disabled={selectedForm.status !== 'published'}>
                        <Copy className="mr-2 h-4 w-4" /> Copier le lien
                      </Button>
                      <Button variant="outline" asChild disabled={selectedForm.status !== 'published'}>
                        <a href={selectedForm.publicUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> Voir</a>
                      </Button>
                      <Button variant="outline" onClick={() => duplicateMutation.mutate(selectedForm.id)} disabled={duplicateMutation.isPending}>
                        <CopyPlus className="mr-2 h-4 w-4" /> Dupliquer
                      </Button>
                      <Button onClick={openEditDialog}><Save className="mr-2 h-4 w-4" /> Modifier</Button>
                      <Button variant="destructive" onClick={deleteSelectedForm} disabled={deleteMutation.isPending}>
                        <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>

              <FormDetailTabs
                selectedForm={selectedForm}
                publicUrl={publicUrl}
                stats={stats}
                statsLoading={statsQuery.isLoading}
                responses={responses}
                onDownloadCsv={downloadCsv}
                onDeleteResponse={deleteResponse}
                isDeletingResponse={deleteResponseMutation.isPending}
              />
            </>
          )}
        </div>
      </div>

      <FormEditorDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        isEditingForm={isEditingForm}
        editingForm={editingForm}
        setEditingForm={setEditingForm}
        selectedTemplate={selectedTemplate}
        onApplyTemplate={applyTemplate}
        draftPublicUrl={draftPublicUrl}
        requiredQuestionCount={requiredQuestionCount}
        formValidation={formValidation}
        onAddQuestion={addQuestion}
        onUpdateQuestion={updateQuestion}
        onMoveQuestion={moveQuestion}
        onRemoveQuestion={removeQuestion}
        onSubmit={submitEditingForm}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
