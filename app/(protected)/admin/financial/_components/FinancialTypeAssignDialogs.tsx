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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  formatCurrency,
  getSubscriptionTypeCount,
  toSubscriptionDuration,
  type AssignFormState,
  type SubscriptionType,
  type TypeFormState,
} from './financial-types';

interface FinancialTypeAssignDialogsProps {
  showCreateTypeModal: boolean;
  setShowCreateTypeModal: (open: boolean) => void;
  typeForm: TypeFormState;
  setTypeForm: (form: TypeFormState) => void;
  resetTypeForm: () => void;
  onCreateType: () => void;
  isCreatingType: boolean;
  showEditTypeModal: boolean;
  setShowEditTypeModal: (open: boolean) => void;
  selectedType: SubscriptionType | null;
  setSelectedType: (type: SubscriptionType | null) => void;
  onSaveEditType: () => void;
  isUpdatingType: boolean;
  showDeleteTypeConfirmDialog: boolean;
  setShowDeleteTypeConfirmDialog: (open: boolean) => void;
  onConfirmDeleteType: (id: string) => void;
  isDeletingType: boolean;
  showAssignModal: boolean;
  setShowAssignModal: (open: boolean) => void;
  activeTypes: SubscriptionType[];
  assignForm: AssignFormState;
  setAssignForm: (form: AssignFormState) => void;
  resetAssignForm: () => void;
  onAssign: () => void;
  isAssigning: boolean;
}

export function FinancialTypeAssignDialogs({
  showCreateTypeModal,
  setShowCreateTypeModal,
  typeForm,
  setTypeForm,
  resetTypeForm,
  onCreateType,
  isCreatingType,
  showEditTypeModal,
  setShowEditTypeModal,
  selectedType,
  setSelectedType,
  onSaveEditType,
  isUpdatingType,
  showDeleteTypeConfirmDialog,
  setShowDeleteTypeConfirmDialog,
  onConfirmDeleteType,
  isDeletingType,
  showAssignModal,
  setShowAssignModal,
  activeTypes,
  assignForm,
  setAssignForm,
  resetAssignForm,
  onAssign,
  isAssigning,
}: FinancialTypeAssignDialogsProps) {
  return (
    <>
      <Dialog open={showCreateTypeModal} onOpenChange={setShowCreateTypeModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Créer un Type de Cotisation</DialogTitle>
            <DialogDescription>Définissez un nouveau modèle de cotisation</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="type-name">Nom *</Label>
              <Input
                id="type-name"
                value={typeForm.name}
                onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                placeholder="Ex: Adhérent Standard"
              />
            </div>
            <div>
              <Label htmlFor="type-description">Description</Label>
              <Input
                id="type-description"
                value={typeForm.description}
                onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                placeholder="Détails du type"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="type-amount">Montant *</Label>
                <Input
                  id="type-amount"
                  type="number"
                  step="0.01"
                  value={typeForm.amount}
                  onChange={(e) => setTypeForm({ ...typeForm, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="type-duration">Durée *</Label>
                <Select
                  value={typeForm.durationType}
                  onValueChange={(val) =>
                    setTypeForm({ ...typeForm, durationType: toSubscriptionDuration(val) })
                  }
                >
                  <SelectTrigger id="type-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensuel</SelectItem>
                    <SelectItem value="quarterly">Trimestriel</SelectItem>
                    <SelectItem value="yearly">Annuel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="type-active"
                checked={typeForm.isActive}
                onChange={(e) => setTypeForm({ ...typeForm, isActive: e.target.checked })}
                className="rounded"
              />
              <Label htmlFor="type-active" className="cursor-pointer">
                Actif
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateTypeModal(false);
                resetTypeForm();
              }}
            >
              Annuler
            </Button>
            <Button onClick={onCreateType} disabled={isCreatingType}>
              {isCreatingType && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditTypeModal} onOpenChange={setShowEditTypeModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier le Type de Cotisation</DialogTitle>
            <DialogDescription>Mettez à jour les détails du type</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-type-name">Nom *</Label>
              <Input
                id="edit-type-name"
                value={typeForm.name}
                onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                placeholder="Ex: Adhérent Standard"
              />
            </div>
            <div>
              <Label htmlFor="edit-type-description">Description</Label>
              <Input
                id="edit-type-description"
                value={typeForm.description}
                onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                placeholder="Détails du type"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-type-amount">Montant *</Label>
                <Input
                  id="edit-type-amount"
                  type="number"
                  step="0.01"
                  value={typeForm.amount}
                  onChange={(e) => setTypeForm({ ...typeForm, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="edit-type-duration">Durée *</Label>
                <Select
                  value={typeForm.durationType}
                  onValueChange={(val) =>
                    setTypeForm({ ...typeForm, durationType: toSubscriptionDuration(val) })
                  }
                >
                  <SelectTrigger id="edit-type-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensuel</SelectItem>
                    <SelectItem value="quarterly">Trimestriel</SelectItem>
                    <SelectItem value="yearly">Annuel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="edit-type-active"
                checked={typeForm.isActive}
                onChange={(e) => setTypeForm({ ...typeForm, isActive: e.target.checked })}
                className="rounded"
              />
              <Label htmlFor="edit-type-active" className="cursor-pointer">
                Actif
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditTypeModal(false);
                setSelectedType(null);
                resetTypeForm();
              }}
            >
              Annuler
            </Button>
            <Button onClick={onSaveEditType} disabled={isUpdatingType}>
              {isUpdatingType && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteTypeConfirmDialog} onOpenChange={setShowDeleteTypeConfirmDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Supprimer le Type</DialogTitle>
            <DialogDescription>
              Etes-vous sûr de vouloir supprimer ce type ? Cette action ne peut pas être annulée.
            </DialogDescription>
          </DialogHeader>
          {selectedType && (
            <div className="bg-muted p-3 rounded-md space-y-2">
              <p className="text-sm">
                <span className="font-medium">Nom:</span> {selectedType.name}
              </p>
              <p className="text-sm">
                <span className="font-medium">Montant:</span>{' '}
                {formatCurrency(selectedType.amountInCents / 100)}
              </p>
              <p className="text-sm">
                <span className="font-medium">Membres:</span>{' '}
                {getSubscriptionTypeCount(selectedType)}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteTypeConfirmDialog(false);
                setSelectedType(null);
              }}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedType && onConfirmDeleteType(selectedType.id)}
              disabled={isDeletingType}
            >
              {isDeletingType && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAssignModal} onOpenChange={setShowAssignModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Attribuer une Cotisation</DialogTitle>
            <DialogDescription>Assignez une cotisation à un membre</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="assign-type">Type de Cotisation *</Label>
              <Select
                value={assignForm.subscriptionTypeId}
                onValueChange={(val) => setAssignForm({ ...assignForm, subscriptionTypeId: val })}
              >
                <SelectTrigger id="assign-type">
                  <SelectValue placeholder="Sélectionner un type" />
                </SelectTrigger>
                <SelectContent>
                  {activeTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      {type.name} - {formatCurrency(type.amountInCents / 100)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="assign-name">Nom du Membre *</Label>
              <Input
                id="assign-name"
                value={assignForm.memberName}
                onChange={(e) => setAssignForm({ ...assignForm, memberName: e.target.value })}
                placeholder="Ex: Jean Dupont"
              />
            </div>
            <div>
              <Label htmlFor="assign-email">Email *</Label>
              <Input
                id="assign-email"
                type="email"
                value={assignForm.memberEmail}
                onChange={(e) => setAssignForm({ ...assignForm, memberEmail: e.target.value })}
                placeholder="Ex: jean@exemple.fr"
              />
            </div>
            <div>
              <Label htmlFor="assign-date">Date de Début</Label>
              <Input
                id="assign-date"
                type="date"
                value={assignForm.startDate}
                onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="assign-method">Mode de Paiement</Label>
              <Select
                value={assignForm.paymentMethod}
                onValueChange={(val) => setAssignForm({ ...assignForm, paymentMethod: val })}
              >
                <SelectTrigger id="assign-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Virement bancaire</SelectItem>
                  <SelectItem value="check">Chèque</SelectItem>
                  <SelectItem value="cash">Espèces</SelectItem>
                  <SelectItem value="card">Carte bancaire</SelectItem>
                  <SelectItem value="other">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="assign-notes">Notes</Label>
              <Input
                id="assign-notes"
                value={assignForm.notes}
                onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
                placeholder="Notes supplémentaires"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAssignModal(false);
                resetAssignForm();
              }}
            >
              Annuler
            </Button>
            <Button onClick={onAssign} disabled={isAssigning}>
              {isAssigning && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Attribuer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
