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
  CONTACT_TYPES,
  CONTACT_TYPE_CONFIG,
  toContactType,
  type Administrator,
  type InteractionFormState,
} from './member-detail-types';

interface MemberDetailDialogsProps {
  addInteractionOpen: boolean;
  setAddInteractionOpen: (open: boolean) => void;
  interactionForm: InteractionFormState;
  setInteractionForm: Dispatch<SetStateAction<InteractionFormState>>;
  onSubmitInteraction: () => void;
  isSubmittingInteraction: boolean;
  assignDialogOpen: boolean;
  setAssignDialogOpen: (open: boolean) => void;
  assignTo: string;
  setAssignTo: (value: string) => void;
  assignNote: string;
  setAssignNote: (value: string) => void;
  admins: Administrator[];
  onSubmitAssign: () => void;
  isSubmittingAssign: boolean;
}

export function MemberDetailDialogs({
  addInteractionOpen,
  setAddInteractionOpen,
  interactionForm,
  setInteractionForm,
  onSubmitInteraction,
  isSubmittingInteraction,
  assignDialogOpen,
  setAssignDialogOpen,
  assignTo,
  setAssignTo,
  assignNote,
  setAssignNote,
  admins,
  onSubmitAssign,
  isSubmittingAssign,
}: MemberDetailDialogsProps) {
  return (
    <>
      <Dialog open={addInteractionOpen} onOpenChange={setAddInteractionOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Ajouter une interaction</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="interaction-type">Type *</Label>
                <Select
                  value={interactionForm.type}
                  onValueChange={(value) =>
                    setInteractionForm((prev) => ({ ...prev, type: toContactType(value) }))
                  }
                >
                  <SelectTrigger id="interaction-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTACT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {CONTACT_TYPE_CONFIG[t].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="interaction-date">Date *</Label>
                <Input
                  id="interaction-date"
                  type="date"
                  value={interactionForm.date}
                  onChange={(e) =>
                    setInteractionForm((prev) => ({ ...prev, date: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="interaction-subject">Sujet *</Label>
              <Input
                id="interaction-subject"
                placeholder="Ex: Appel de découverte"
                value={interactionForm.subject}
                onChange={(e) =>
                  setInteractionForm((prev) => ({ ...prev, subject: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="interaction-duration">Durée (minutes)</Label>
              <Input
                id="interaction-duration"
                type="number"
                placeholder="30"
                value={interactionForm.duration}
                onChange={(e) =>
                  setInteractionForm((prev) => ({ ...prev, duration: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="interaction-description">Description *</Label>
              <Textarea
                id="interaction-description"
                placeholder="Résumé de l'échange..."
                rows={3}
                value={interactionForm.description}
                onChange={(e) =>
                  setInteractionForm((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="interaction-notes">Notes</Label>
              <Textarea
                id="interaction-notes"
                placeholder="Notes additionnelles..."
                rows={2}
                value={interactionForm.notes}
                onChange={(e) =>
                  setInteractionForm((prev) => ({ ...prev, notes: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddInteractionOpen(false)}>
              Annuler
            </Button>
            <Button onClick={onSubmitInteraction} disabled={isSubmittingInteraction}>
              {isSubmittingInteraction && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Ajouter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Attribuer un responsable</DialogTitle>
            <DialogDescription>
              Choisissez l&apos;admin responsable de ce membre/prospect
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="assign-admin">Responsable *</Label>
              <Select value={assignTo} onValueChange={setAssignTo}>
                <SelectTrigger id="assign-admin">
                  <SelectValue placeholder="Choisir un admin..." />
                </SelectTrigger>
                <SelectContent>
                  {admins.map((admin) => (
                    <SelectItem key={admin.email} value={admin.email}>
                      <span className="font-medium">
                        {admin.firstName && admin.lastName
                          ? `${admin.firstName} ${admin.lastName}`
                          : admin.email}
                      </span>
                      {admin.firstName && admin.lastName && (
                        <span className="text-muted-foreground text-xs ml-2">
                          — {admin.email}
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="assign-note">Note (optionnel)</Label>
              <Textarea
                id="assign-note"
                placeholder="Ex: Transfert suite à départ..."
                rows={2}
                value={assignNote}
                onChange={(e) => setAssignNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={onSubmitAssign} disabled={isSubmittingAssign}>
              {isSubmittingAssign && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
