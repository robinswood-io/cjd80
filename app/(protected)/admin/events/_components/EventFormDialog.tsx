'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import {
  toButtonMode,
  toEventStatus,
  type EventFormState,
} from './events-types';

interface EventFormDialogProps {
  mode: 'create' | 'edit';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: EventFormState;
  setFormData: Dispatch<SetStateAction<EventFormState>>;
  onSubmit: () => void;
  isPending: boolean;
}

export function EventFormDialog({
  mode,
  open,
  onOpenChange,
  formData,
  setFormData,
  onSubmit,
  isPending,
}: EventFormDialogProps) {
  const isEdit = mode === 'edit';
  const idPrefix = isEdit ? 'edit-' : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Modifier l'événement" : 'Créer un événement'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Modifiez les informations de l'événement"
              : "Remplissez les informations de l'événement"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor={`${idPrefix}title`}>Titre *</Label>
            <Input
              id={`${idPrefix}title`}
              name={isEdit ? undefined : 'title'}
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Titre de l'événement"
            />
          </div>
          <div>
            <Label htmlFor={`${idPrefix}description`}>Description</Label>
            <Textarea
              id={`${idPrefix}description`}
              name={isEdit ? undefined : 'description'}
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Description de l'événement"
              rows={4}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor={`${idPrefix}date`}>Date et heure *</Label>
              <Input
                id={`${idPrefix}date`}
                name={isEdit ? undefined : 'date'}
                type="datetime-local"
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor={`${idPrefix}location`}>Lieu</Label>
              <Input
                id={`${idPrefix}location`}
                name={isEdit ? undefined : 'location'}
                value={formData.location}
                onChange={(e) => setFormData((prev) => ({ ...prev, location: e.target.value }))}
                placeholder="Lieu de l'événement"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor={`${idPrefix}maxParticipants`}>Nombre max de participants</Label>
              <Input
                id={`${idPrefix}maxParticipants`}
                type="number"
                value={formData.maxParticipants}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, maxParticipants: e.target.value }))
                }
                placeholder="Illimité si vide"
              />
            </div>
            <div>
              <Label htmlFor={`${idPrefix}status`}>Statut</Label>
              <Select
                value={formData.status}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, status: toEventStatus(value) }))
                }
              >
                <SelectTrigger id={`${idPrefix}status`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Brouillon</SelectItem>
                  <SelectItem value="published">Publié</SelectItem>
                  <SelectItem value="postponed">Reporté</SelectItem>
                  <SelectItem value="cancelled">Annulé</SelectItem>
                  {isEdit && <SelectItem value="completed">Terminé</SelectItem>}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor={`${idPrefix}helloAssoLink`}>Lien HelloAsso</Label>
            <Input
              id={`${idPrefix}helloAssoLink`}
              value={formData.helloAssoLink}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, helloAssoLink: e.target.value }))
              }
              placeholder="https://..."
            />
          </div>
          <div className="space-y-3 border-t pt-4">
            <Label className="font-semibold">Affichage public</Label>
            <div className="flex items-center space-x-3">
              <input
                type="checkbox"
                id={`${idPrefix}showInscriptionsCount`}
                checked={formData.showInscriptionsCount}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, showInscriptionsCount: e.target.checked }))
                }
                className="h-4 w-4 rounded border-border"
              />
              <label
                htmlFor={`${idPrefix}showInscriptionsCount`}
                className="text-sm font-medium text-foreground cursor-pointer"
              >
                Afficher le nombre d&apos;inscrits publiquement
              </label>
            </div>
            <div className="flex items-center space-x-3">
              <input
                type="checkbox"
                id={`${idPrefix}showAvailableSeats`}
                checked={formData.showAvailableSeats}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, showAvailableSeats: e.target.checked }))
                }
                className="h-4 w-4 rounded border-border"
              />
              <label
                htmlFor={`${idPrefix}showAvailableSeats`}
                className="text-sm font-medium text-foreground cursor-pointer"
              >
                Afficher le nombre de places disponibles
              </label>
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <Label className="font-semibold">Options d&apos;inscription</Label>

            <div className="flex items-center space-x-3">
              <input
                type="checkbox"
                id={`${idPrefix}allowUnsubscribe`}
                checked={formData.allowUnsubscribe}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, allowUnsubscribe: e.target.checked }))
                }
                className="h-4 w-4 rounded border-border"
              />
              <label
                htmlFor={`${idPrefix}allowUnsubscribe`}
                className="text-sm font-medium text-foreground cursor-pointer"
              >
                Autoriser les désinscriptions
              </label>
            </div>

            <div className="flex items-center space-x-3">
              <input
                type="checkbox"
                id={`${idPrefix}redUnsubscribeButton`}
                checked={formData.redUnsubscribeButton}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, redUnsubscribeButton: e.target.checked }))
                }
                className="h-4 w-4 rounded border-border"
                disabled={!formData.allowUnsubscribe}
              />
              <label
                htmlFor={`${idPrefix}redUnsubscribeButton`}
                className="text-sm font-medium text-foreground cursor-pointer"
              >
                Bouton rouge pour désinscription
              </label>
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${idPrefix}buttonMode`}>Mode d&apos;affichage des boutons</Label>
              <select
                id={`${idPrefix}buttonMode`}
                value={formData.buttonMode}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, buttonMode: toButtonMode(e.target.value) }))
                }
                className="w-full px-3 py-2 border border-border bg-background rounded-md"
              >
                <option value="subscribe">Inscription uniquement</option>
                <option value="unsubscribe">Désinscription uniquement</option>
                <option value="both">Les deux (inscription + désinscription)</option>
                <option value="custom">Personnalisé</option>
              </select>
            </div>

            {formData.buttonMode === 'custom' && (
              <div className="space-y-2">
                <Label htmlFor={`${idPrefix}customButtonText`}>
                  Texte personnalisé du bouton
                </Label>
                <Input
                  id={`${idPrefix}customButtonText`}
                  value={formData.customButtonText}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, customButtonText: e.target.value }))
                  }
                  placeholder="Ex: S'inscrire à l'événement"
                />
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {isEdit ? 'Enregistrer' : 'Créer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
