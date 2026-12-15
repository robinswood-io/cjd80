'use client';

import type { Dispatch, SetStateAction } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Check, RotateCw, Send, X } from 'lucide-react';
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
  type FormItem,
  type FormSyndication,
  type Organization,
} from './federation-types';

interface FederationFormsTabProps {
  organizations: Organization[];
  regions: Organization[];
  sections: Organization[];
  forms: FormItem[];
  formId: string;
  setFormId: (value: string) => void;
  formSourceOrganizationId: string;
  setFormSourceOrganizationId: (value: string) => void;
  selectedForm: FormItem | undefined;
  includeFormResponses: boolean;
  setIncludeFormResponses: (value: boolean) => void;
  formTargetOrganizationId: string;
  setFormTargetOrganizationId: (value: string) => void;
  formTargetOrganizationIds: string[];
  setFormTargetOrganizationIds: Dispatch<SetStateAction<string[]>>;
  selectedFormTargetsLabel: string;
  onProposeFormUpward: () => void;
  isProposingFormUpward: boolean;
  onPublishFormDownward: () => void;
  isPublishingFormDownward: boolean;
  formSyndications: FormSyndication[];
  formSyndicationFilter: string;
  setFormSyndicationFilter: (value: string) => void;
  onUpdateFormSyndication: (payload: { id: string; status: string }) => void;
  onSyncFormSyndication: (id: string) => void;
  isSyncingFormSyndication: boolean;
}

export function FederationFormsTab({
  organizations,
  regions,
  sections,
  forms,
  formId,
  setFormId,
  formSourceOrganizationId,
  setFormSourceOrganizationId,
  selectedForm,
  includeFormResponses,
  setIncludeFormResponses,
  formTargetOrganizationId,
  setFormTargetOrganizationId,
  formTargetOrganizationIds,
  setFormTargetOrganizationIds,
  selectedFormTargetsLabel,
  onProposeFormUpward,
  isProposingFormUpward,
  onPublishFormDownward,
  isPublishingFormDownward,
  formSyndications,
  formSyndicationFilter,
  setFormSyndicationFilter,
  onUpdateFormSyndication,
  onSyncFormSyndication,
  isSyncingFormSyndication,
}: FederationFormsTabProps) {
  return (
    <TabsContent value="forms" className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Partager un formulaire / sondage</CardTitle>
          <CardDescription>
            Flux montant Section → Région, ou descendant Région → Sections. Les réponses ne sont
            consolidées qu’en agrégats et seulement si l’option est cochée.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="fed-form-select">Formulaire</Label>
              <Select
                value={formId || 'none'}
                onValueChange={(value) => setFormId(value === 'none' ? '' : value)}
              >
                <SelectTrigger id="fed-form-select">
                  <SelectValue placeholder="Sélectionner un formulaire" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sélectionner</SelectItem>
                  {forms.map((form) => (
                    <SelectItem key={form.id} value={form.id}>
                      {form.title} — v{form.version} ({form.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fed-form-source">Organisation source</Label>
              <Select
                value={formSourceOrganizationId || 'auto'}
                onValueChange={(value) =>
                  setFormSourceOrganizationId(value === 'auto' ? '' : value)
                }
              >
                <SelectTrigger id="fed-form-source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Organisation du formulaire</SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border p-3 text-sm text-muted-foreground">
              {selectedForm ? (
                <>
                  <div className="font-medium text-foreground">{selectedForm.title}</div>
                  <div>
                    /{selectedForm.slug} · v{selectedForm.version} ·{' '}
                    {selectedForm.questionCount ?? 0} questions
                  </div>
                  <div>{selectedForm.responseCount ?? 0} réponses locales</div>
                </>
              ) : (
                'Choisissez un formulaire à fédérer.'
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border p-3 text-sm">
            <input
              id="federation-include-responses"
              type="checkbox"
              checked={includeFormResponses}
              onChange={(event) => setIncludeFormResponses(event.target.checked)}
              className="mt-1"
            />
            <label htmlFor="federation-include-responses" className="cursor-pointer">
              <span className="font-medium">Inclure la consolidation agrégée des réponses</span>
              <span className="block text-muted-foreground">
                Envoie uniquement compteurs/statistiques par question, sans exports CSV ni réponses
                libres brutes.
              </span>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ArrowUpFromLine className="h-5 w-5" /> Section → Région
                </CardTitle>
                <CardDescription>
                  Proposer un formulaire local à une région mère.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label htmlFor="fed-form-region">Région cible</Label>
                <Select
                  value={formTargetOrganizationId || 'none'}
                  onValueChange={(value) =>
                    setFormTargetOrganizationId(value === 'none' ? '' : value)
                  }
                >
                  <SelectTrigger id="fed-form-region">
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
                  onClick={onProposeFormUpward}
                  disabled={!formId || !formTargetOrganizationId || isProposingFormUpward}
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
                  Distribuer un formulaire régional vers des sections explicitement liées.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label htmlFor="fed-form-sections">Sections cibles</Label>
                <Select
                  value="add"
                  onValueChange={(value) => {
                    if (value !== 'add' && !formTargetOrganizationIds.includes(value)) {
                      setFormTargetOrganizationIds([...formTargetOrganizationIds, value]);
                    }
                  }}
                >
                  <SelectTrigger id="fed-form-sections">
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
                {formTargetOrganizationIds.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formTargetOrganizationIds.map((id) => {
                      const orgName = organizations.find((org) => org.id === id)?.name;
                      return (
                        <Badge key={id} variant="outline" className="gap-1">
                          {orgName}
                          <button
                            type="button"
                            aria-label={`Retirer ${orgName ?? id}`}
                            onClick={() =>
                              setFormTargetOrganizationIds(
                                formTargetOrganizationIds.filter((targetId) => targetId !== id),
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
                  onClick={onPublishFormDownward}
                  disabled={
                    !formId || formTargetOrganizationIds.length === 0 || isPublishingFormDownward
                  }
                >
                  <Send className="h-4 w-4 mr-2" /> Publier vers{' '}
                  {selectedFormTargetsLabel || 'les sections'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Syndications de formulaires</CardTitle>
            <CardDescription>
              Copies fédérées, sync inter-instance et agrégats de réponses.
            </CardDescription>
          </div>
          <Select value={formSyndicationFilter} onValueChange={setFormSyndicationFilter}>
            <SelectTrigger className="w-[180px]">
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
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Formulaire</TableHead>
                <TableHead>Flux</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Réponses</TableHead>
                <TableHead>Sync</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {formSyndications.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Aucune syndication de formulaire.
                  </TableCell>
                </TableRow>
              ) : (
                formSyndications.map((syndication) => (
                  <TableRow key={syndication.id}>
                    <TableCell>
                      <div className="font-medium">{syndication.formTitle}</div>
                      <div className="text-xs text-muted-foreground">
                        /{syndication.formSlug} · v{syndication.formVersion} ·{' '}
                        {syndication.formStatus}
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
                      {syndication.includeResponses ? (
                        <div className="text-sm">
                          <Badge variant="outline">Agrégats activés</Badge>
                          <div className="text-xs text-muted-foreground mt-1">
                            {syndication.responseCount ?? 0} réponses · dernier{' '}
                            {formatDate(syndication.lastResponseAt ?? undefined)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Non consolidées</span>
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
                          onUpdateFormSyndication({ id: syndication.id, status: 'accepted' })
                        }
                      >
                        <Check className="h-4 w-4 mr-1" /> Accepter
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onUpdateFormSyndication({ id: syndication.id, status: 'rejected' })
                        }
                      >
                        <X className="h-4 w-4 mr-1" /> Refuser
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSyncFormSyndication(syndication.id)}
                        disabled={isSyncingFormSyndication}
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
