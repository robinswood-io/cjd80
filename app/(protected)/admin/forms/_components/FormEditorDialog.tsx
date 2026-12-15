'use client';

import type { Dispatch, SetStateAction } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileQuestion,
  ListChecks,
  Loader2,
  Plus,
  Save,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { FormQuestionCard } from './FormQuestionCard';
import {
  formTemplates,
  optionQuestionTypes,
  questionTypeLabel,
  quickQuestionTypes,
  slugify,
  statusLabel,
  statusVariant,
  toFormStatus,
  type EditableForm,
  type QuestionType,
  type SurveyQuestion,
} from './forms-types';

interface FormEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEditingForm: boolean;
  editingForm: EditableForm;
  setEditingForm: Dispatch<SetStateAction<EditableForm>>;
  selectedTemplate: string;
  onApplyTemplate: (templateKey: string) => void;
  draftPublicUrl: string;
  requiredQuestionCount: number;
  formValidation: {
    errors: string[];
    warnings: string[];
    completion: number;
    slugSuggestion: string | null;
  };
  onAddQuestion: (type?: QuestionType) => void;
  onUpdateQuestion: (index: number, patch: Partial<SurveyQuestion>) => void;
  onMoveQuestion: (index: number, direction: -1 | 1) => void;
  onRemoveQuestion: (index: number) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

function renderQuestionPreviewControl(question: SurveyQuestion) {
  if (question.type === 'textarea') {
    return <Textarea disabled placeholder="Réponse longue" className="mt-2 min-h-20 resize-none" />;
  }
  if (question.type === 'rating') {
    return (
      <div className="mt-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((note) => (
          <span
            key={note}
            className="flex h-7 w-7 items-center justify-center rounded-full border bg-background text-xs"
          >
            {note}
          </span>
        ))}
      </div>
    );
  }
  if (question.type === 'checkbox') {
    return (
      <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        <span className="h-4 w-4 rounded border bg-background" /> Oui
      </div>
    );
  }
  if (optionQuestionTypes.has(question.type)) {
    return (
      <div className="mt-3 space-y-2">
        {(question.options ?? []).slice(0, 4).map((option, optionIndex) => (
          <div
            key={`${option.value}-${optionIndex}`}
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <span
              className={
                question.type === 'multiselect'
                  ? 'h-4 w-4 rounded border bg-background'
                  : 'h-4 w-4 rounded-full border bg-background'
              }
            />
            {option.label || `Option ${optionIndex + 1}`}
          </div>
        ))}
      </div>
    );
  }

  const inputType =
    question.type === 'email'
      ? 'email'
      : question.type === 'phone'
        ? 'tel'
        : question.type === 'number'
          ? 'number'
          : question.type === 'date'
            ? 'date'
            : 'text';
  return <Input disabled type={inputType} placeholder="Réponse" className="mt-2" />;
}

export function FormEditorDialog({
  open,
  onOpenChange,
  isEditingForm,
  editingForm,
  setEditingForm,
  selectedTemplate,
  onApplyTemplate,
  draftPublicUrl,
  requiredQuestionCount,
  formValidation,
  onAddQuestion,
  onUpdateQuestion,
  onMoveQuestion,
  onRemoveQuestion,
  onSubmit,
  isSubmitting,
}: FormEditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[1180px] gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b bg-muted/30 px-6 py-5 pr-12">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  {isEditingForm ? (
                    <Settings2 className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {isEditingForm ? 'Modification' : 'Création'}
                </Badge>
                <Badge variant={statusVariant(editingForm.status)}>
                  {statusLabel(editingForm.status)}
                </Badge>
              </div>
              <DialogTitle className="text-2xl">
                {isEditingForm ? 'Modifier le formulaire' : 'Créer un formulaire'}
              </DialogTitle>
              <DialogDescription>
                Un parcours guidé pour préparer le lien public, les questions, la collecte RGPD et
                la publication.
              </DialogDescription>
            </div>
            <div className="min-w-[220px] rounded-xl border bg-background p-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Complétude</span>
                <span className="font-medium text-foreground">{formValidation.completion}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${formValidation.completion}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {editingForm.questions.length} question(s), dont {requiredQuestionCount}{' '}
                obligatoire(s)
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="max-h-[calc(92vh-178px)] overflow-y-auto px-6 py-5">
            <div className="space-y-5">
              {!isEditingForm && (
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Sparkles className="h-4 w-4 text-primary" />
                      Démarrer vite
                    </CardTitle>
                    <CardDescription>
                      Choisissez un modèle, puis ajustez les champs avant publication.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => onApplyTemplate('blank')}
                      className={`rounded-xl border bg-background p-4 text-left transition hover:border-primary hover:shadow-sm ${selectedTemplate === 'blank' ? 'border-primary ring-2 ring-primary/20' : ''}`}
                    >
                      <div className="flex items-center gap-2 font-medium">
                        <FileQuestion className="h-4 w-4" /> Vierge
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Base neutre avec deux questions prêtes à adapter.
                      </p>
                    </button>
                    {Object.entries(formTemplates).map(([key, template]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onApplyTemplate(key)}
                        className={`rounded-xl border bg-background p-4 text-left transition hover:border-primary hover:shadow-sm ${selectedTemplate === key ? 'border-primary ring-2 ring-primary/20' : ''}`}
                      >
                        <div className="font-medium">{template.label}</div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {template.description}
                        </p>
                        <div className="mt-3 text-xs text-primary">
                          {template.form.questions.length} questions
                        </div>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileQuestion className="h-4 w-4" /> 1. Identité publique
                  </CardTitle>
                  <CardDescription>
                    Ce bloc détermine le titre visible, l’adresse publique et le contexte donné aux
                    répondants.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="form-title">Titre</Label>
                    <Input
                      id="form-title"
                      value={editingForm.title}
                      onChange={(event) =>
                        setEditingForm({
                          ...editingForm,
                          title: event.target.value,
                          slug: editingForm.slug || slugify(event.target.value),
                        })
                      }
                      placeholder="Ex : Satisfaction soirée réseau"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="form-slug">Slug public</Label>
                    <div className="flex rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                      <span className="hidden items-center border-r bg-muted px-3 text-sm text-muted-foreground sm:flex">
                        /forms/
                      </span>
                      <Input
                        id="form-slug"
                        value={editingForm.slug}
                        onChange={(event) =>
                          setEditingForm({ ...editingForm, slug: slugify(event.target.value) })
                        }
                        placeholder="mon-sondage"
                        className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                      />
                    </div>
                    <div className="space-y-2">
                      <p className="truncate text-xs text-muted-foreground">
                        Aperçu : {draftPublicUrl}
                      </p>
                      {formValidation.slugSuggestion && (
                        <div className="flex flex-col gap-2 rounded-lg border border-warning bg-warning-light p-3 text-xs text-warning-dark sm:flex-row sm:items-center sm:justify-between">
                          <span>
                            Cette URL existe déjà. Suggestion : /forms/
                            {formValidation.slugSuggestion}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 border-warning bg-background text-xs"
                            onClick={() =>
                              setEditingForm({
                                ...editingForm,
                                slug: formValidation.slugSuggestion ?? editingForm.slug,
                              })
                            }
                          >
                            Utiliser
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="form-description">Description courte</Label>
                    <Textarea
                      id="form-description"
                      value={editingForm.description ?? ''}
                      onChange={(event) =>
                        setEditingForm({ ...editingForm, description: event.target.value })
                      }
                      placeholder="Expliquez en une ou deux phrases pourquoi vous collectez ces réponses."
                      className="min-h-24"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <ListChecks className="h-4 w-4" /> 2. Questions
                      </CardTitle>
                      <CardDescription>
                        Ajoutez, ordonnez et configurez les champs. Les choix nécessitent au moins
                        deux options.
                      </CardDescription>
                    </div>
                    <Button type="button" variant="outline" onClick={() => onAddQuestion()}>
                      <Plus className="mr-2 h-4 w-4" /> Ajouter une question
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2 rounded-xl border bg-muted/30 p-3">
                    {quickQuestionTypes.map((type) => (
                      <Button
                        key={type}
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onAddQuestion(type)}
                      >
                        <Plus className="mr-1.5 h-3.5 w-3.5" /> {questionTypeLabel(type)}
                      </Button>
                    ))}
                  </div>

                  {editingForm.questions.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                      Aucune question pour le moment. Ajoutez un champ depuis la barre ci-dessus.
                    </div>
                  ) : (
                    editingForm.questions.map((question, index) => (
                      <FormQuestionCard
                        key={question.id ?? index}
                        question={question}
                        index={index}
                        totalQuestions={editingForm.questions.length}
                        onUpdate={onUpdateQuestion}
                        onMove={onMoveQuestion}
                        onRemove={onRemoveQuestion}
                      />
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Settings2 className="h-4 w-4" /> 3. Collecte, RGPD & publication
                  </CardTitle>
                  <CardDescription>
                    Réglez le statut, la confirmation et les limites de conservation.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="form-status">Statut</Label>
                    <Select
                      value={editingForm.status}
                      onValueChange={(value) =>
                        setEditingForm({ ...editingForm, status: toFormStatus(value) })
                      }
                    >
                      <SelectTrigger id="form-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Brouillon — invisible</SelectItem>
                        <SelectItem value="published">Publié — lien actif</SelectItem>
                        <SelectItem value="closed">Fermé — réponses bloquées</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="form-success-message">Message de confirmation</Label>
                    <Input
                      id="form-success-message"
                      value={editingForm.successMessage ?? ''}
                      onChange={(event) =>
                        setEditingForm({ ...editingForm, successMessage: event.target.value })
                      }
                      placeholder="Merci, votre réponse a bien été enregistrée."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="form-expires-at">Date de fermeture automatique</Label>
                    <Input
                      id="form-expires-at"
                      type="datetime-local"
                      value={
                        editingForm.expiresAt
                          ? new Date(editingForm.expiresAt).toISOString().slice(0, 16)
                          : ''
                      }
                      onChange={(event) =>
                        setEditingForm({
                          ...editingForm,
                          expiresAt: event.target.value
                            ? new Date(event.target.value).toISOString()
                            : null,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="form-retention-days">Rétention des réponses (jours)</Label>
                    <Input
                      id="form-retention-days"
                      type="number"
                      min={1}
                      max={3650}
                      value={editingForm.retentionDays ?? ''}
                      onChange={(event) =>
                        setEditingForm({
                          ...editingForm,
                          retentionDays: event.target.value ? Number(event.target.value) : null,
                        })
                      }
                      placeholder="Ex : 365"
                    />
                  </div>
                  <div className="grid gap-3 md:col-span-2 md:grid-cols-3">
                    <div className="flex items-center justify-between rounded-xl border p-4">
                      <div>
                        <Label htmlFor="form-collect-respondent">Collecter nom/email</Label>
                        <p className="text-xs text-muted-foreground">
                          Ajoute les champs répondant.
                        </p>
                      </div>
                      <Switch
                        id="form-collect-respondent"
                        checked={editingForm.collectRespondentInfo}
                        onCheckedChange={(checked) =>
                          setEditingForm({ ...editingForm, collectRespondentInfo: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border p-4">
                      <div>
                        <Label htmlFor="form-allow-multiple">Réponses multiples</Label>
                        <p className="text-xs text-muted-foreground">
                          Autorise plusieurs soumissions.
                        </p>
                      </div>
                      <Switch
                        id="form-allow-multiple"
                        checked={editingForm.allowMultipleSubmissions}
                        onCheckedChange={(checked) =>
                          setEditingForm({ ...editingForm, allowMultipleSubmissions: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border p-4">
                      <div>
                        <Label htmlFor="form-require-consent">Consentement RGPD</Label>
                        <p className="text-xs text-muted-foreground">Exige une acceptation.</p>
                      </div>
                      <Switch
                        id="form-require-consent"
                        checked={editingForm.requireConsent}
                        onCheckedChange={(checked) =>
                          setEditingForm({ ...editingForm, requireConsent: checked })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="form-consent-text">Texte de consentement</Label>
                    <Textarea
                      id="form-consent-text"
                      value={editingForm.consentText ?? ''}
                      onChange={(event) =>
                        setEditingForm({ ...editingForm, consentText: event.target.value })
                      }
                      disabled={!editingForm.requireConsent}
                      className="min-h-20 disabled:opacity-60"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <aside className="hidden max-h-[calc(92vh-178px)] overflow-y-auto border-l bg-muted/20 p-5 lg:block">
            <div className="space-y-4">
              {formValidation.errors.length > 0 ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>À corriger avant enregistrement</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-2 list-disc space-y-1 pl-4">
                      {formValidation.errors.slice(0, 5).map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>Prêt à enregistrer</AlertTitle>
                  <AlertDescription>
                    La structure minimale est valide. Vérifiez l’aperçu avant publication.
                  </AlertDescription>
                </Alert>
              )}

              {formValidation.warnings.length > 0 && (
                <div className="rounded-xl border bg-background p-4 text-sm">
                  <div className="font-medium">Conseils</div>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                    {formValidation.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Eye className="h-4 w-4" /> Aperçu répondant
                  </CardTitle>
                  <CardDescription className="truncate">{draftPublicUrl}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl border bg-background p-4">
                    <div className="text-lg font-semibold">
                      {editingForm.title || 'Titre du formulaire'}
                    </div>
                    {editingForm.description ? (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {editingForm.description}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">
                        Description affichée aux répondants.
                      </p>
                    )}
                  </div>

                  {editingForm.collectRespondentInfo && (
                    <div className="space-y-2 rounded-xl border bg-background p-4">
                      <div className="text-sm font-medium">Informations répondant</div>
                      <Input disabled placeholder="Nom" />
                      <Input disabled placeholder="Email" />
                    </div>
                  )}

                  <div className="space-y-3">
                    {editingForm.questions.slice(0, 5).map((question, index) => (
                      <div key={question.id ?? index} className="rounded-xl border bg-background p-4">
                        <div className="text-sm font-medium">
                          {index + 1}. {question.label || 'Question sans titre'}{' '}
                          {question.required && <span className="text-destructive">*</span>}
                        </div>
                        {question.description && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {question.description}
                          </p>
                        )}
                        {renderQuestionPreviewControl(question)}
                      </div>
                    ))}
                    {editingForm.questions.length > 5 && (
                      <div className="rounded-xl border border-dashed bg-background p-3 text-center text-xs text-muted-foreground">
                        + {editingForm.questions.length - 5} question(s) dans le formulaire complet
                      </div>
                    )}
                  </div>

                  {editingForm.requireConsent && (
                    <div className="rounded-xl border bg-background p-4 text-sm text-muted-foreground">
                      <span className="mr-2 inline-block h-4 w-4 rounded border align-middle" />
                      {editingForm.consentText || 'Consentement requis'}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </aside>
        </div>

        <DialogFooter className="border-t bg-background px-6 py-4">
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:space-x-0">
            <div className="text-xs text-muted-foreground">
              {formValidation.errors.length > 0
                ? `${formValidation.errors.length} correction(s) requise(s)`
                : 'Structure valide'}{' '}
              · Version {editingForm.version}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button
                onClick={onSubmit}
                disabled={isSubmitting || formValidation.errors.length > 0}
              >
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {isEditingForm ? 'Enregistrer les modifications' : 'Créer le formulaire'}
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
