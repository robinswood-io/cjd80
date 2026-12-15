'use client';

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
import type { EditMemberFormData, Member } from './members-types';

interface EditMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedMember: Member | null;
  editFormData: EditMemberFormData;
  onFormChange: (field: keyof EditMemberFormData, value: string) => void;
  onClose: () => void;
  onSave: () => void;
  isSaving: boolean;
}

export function EditMemberDialog({
  open,
  onOpenChange,
  selectedMember,
  editFormData,
  onFormChange,
  onClose,
  onSave,
  isSaving,
}: EditMemberDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Modifier le membre</DialogTitle>
          <DialogDescription>Mettez à jour les informations du membre</DialogDescription>
        </DialogHeader>

        {selectedMember && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={selectedMember.email}
                disabled
                className="bg-muted"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-firstName">Prénom *</Label>
              <Input
                id="edit-firstName"
                placeholder="Prénom"
                value={editFormData.firstName}
                onChange={(e) => onFormChange('firstName', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-lastName">Nom *</Label>
              <Input
                id="edit-lastName"
                placeholder="Nom"
                value={editFormData.lastName}
                onChange={(e) => onFormChange('lastName', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-company">Entreprise</Label>
              <Input
                id="edit-company"
                placeholder="Entreprise"
                value={editFormData.company}
                onChange={(e) => onFormChange('company', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-phone">Téléphone</Label>
              <Input
                id="edit-phone"
                placeholder="Téléphone"
                value={editFormData.phone}
                onChange={(e) => onFormChange('phone', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-role">Poste</Label>
              <Input
                id="edit-role"
                placeholder="Directeur, Développeur, etc."
                value={editFormData.role}
                onChange={(e) => onFormChange('role', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-cjdRole">Rôle CJD</Label>
              <Input
                id="edit-cjdRole"
                placeholder="Président, Trésorier, Membre, etc."
                value={editFormData.cjdRole}
                onChange={(e) => onFormChange('cjdRole', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-notes">Notes</Label>
              <Input
                id="edit-notes"
                placeholder="Notes additionnelles"
                value={editFormData.notes}
                onChange={(e) => onFormChange('notes', e.target.value)}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Annuler
          </Button>
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Enregistrement...
              </>
            ) : (
              'Enregistrer'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
