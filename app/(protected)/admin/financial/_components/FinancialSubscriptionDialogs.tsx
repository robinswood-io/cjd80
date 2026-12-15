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
  getStatusLabel,
  getSubscriptionTypeLabel,
  toSubscriptionDuration,
  toSubscriptionKind,
  type MemberSubscription,
  type SubscriptionFormState,
} from './financial-types';

interface FinancialSubscriptionDialogsProps {
  showCreateSubscriptionModal: boolean;
  setShowCreateSubscriptionModal: (open: boolean) => void;
  subscriptionForm: SubscriptionFormState;
  setSubscriptionForm: (form: SubscriptionFormState) => void;
  onCreateSubscription: () => void;
  isCreatingSubscription: boolean;
  showEditSubscriptionModal: boolean;
  setShowEditSubscriptionModal: (open: boolean) => void;
  editSubscriptionForm: SubscriptionFormState;
  setEditSubscriptionForm: (form: SubscriptionFormState) => void;
  selectedSubscription: MemberSubscription | null;
  setSelectedSubscription: (subscription: MemberSubscription | null) => void;
  resetEditSubscriptionForm: () => void;
  onSaveEditSubscription: () => void;
  isUpdatingSubscription: boolean;
  showDeleteSubscriptionConfirmDialog: boolean;
  setShowDeleteSubscriptionConfirmDialog: (open: boolean) => void;
  onConfirmDeleteSubscription: () => void;
  isDeletingSubscription: boolean;
}

export function FinancialSubscriptionDialogs({
  showCreateSubscriptionModal,
  setShowCreateSubscriptionModal,
  subscriptionForm,
  setSubscriptionForm,
  onCreateSubscription,
  isCreatingSubscription,
  showEditSubscriptionModal,
  setShowEditSubscriptionModal,
  editSubscriptionForm,
  setEditSubscriptionForm,
  selectedSubscription,
  setSelectedSubscription,
  resetEditSubscriptionForm,
  onSaveEditSubscription,
  isUpdatingSubscription,
  showDeleteSubscriptionConfirmDialog,
  setShowDeleteSubscriptionConfirmDialog,
  onConfirmDeleteSubscription,
  isDeletingSubscription,
}: FinancialSubscriptionDialogsProps) {
  return (
    <>
      <Dialog open={showCreateSubscriptionModal} onOpenChange={setShowCreateSubscriptionModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Creer une cotisation</DialogTitle>
            <DialogDescription>Enregistrez une nouvelle cotisation d'adherent</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="subscription-name">Nom Adherent *</Label>
                <Input
                  id="subscription-name"
                  value={subscriptionForm.memberName}
                  onChange={(e) =>
                    setSubscriptionForm({ ...subscriptionForm, memberName: e.target.value })
                  }
                  placeholder="Ex: Jean Dupont"
                />
              </div>
              <div>
                <Label htmlFor="subscription-email">Email *</Label>
                <Input
                  id="subscription-email"
                  type="email"
                  value={subscriptionForm.memberEmail}
                  onChange={(e) =>
                    setSubscriptionForm({ ...subscriptionForm, memberEmail: e.target.value })
                  }
                  placeholder="Ex: jean@exemple.fr"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="subscription-type">Type de Cotisation *</Label>
                <Select
                  value={subscriptionForm.subscriptionType}
                  onValueChange={(val) =>
                    setSubscriptionForm({ ...subscriptionForm, subscriptionType: toSubscriptionKind(val) })
                  }
                >
                  <SelectTrigger id="subscription-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="adherent">Adherent</SelectItem>
                    <SelectItem value="parrain">Parrain</SelectItem>
                    <SelectItem value="bienfaiteur">Bienfaiteur</SelectItem>
                    <SelectItem value="autre">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="subscription-amount">Montant *</Label>
                <Input
                  id="subscription-amount"
                  type="number"
                  step="0.01"
                  value={subscriptionForm.amount}
                  onChange={(e) =>
                    setSubscriptionForm({ ...subscriptionForm, amount: e.target.value })
                  }
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="subscription-duration">Duree *</Label>
                <Select
                  value={subscriptionForm.durationType}
                  onValueChange={(val) =>
                    setSubscriptionForm({
                      ...subscriptionForm,
                      durationType: toSubscriptionDuration(val),
                    })
                  }
                >
                  <SelectTrigger id="subscription-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensuel</SelectItem>
                    <SelectItem value="quarterly">Trimestriel</SelectItem>
                    <SelectItem value="yearly">Annuel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="subscription-date">Date de Paiement *</Label>
                <Input
                  id="subscription-date"
                  type="date"
                  value={subscriptionForm.paymentDate}
                  onChange={(e) =>
                    setSubscriptionForm({ ...subscriptionForm, paymentDate: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="subscription-method">Mode de Paiement</Label>
              <Select
                value={subscriptionForm.paymentMethod}
                onValueChange={(val) =>
                  setSubscriptionForm({ ...subscriptionForm, paymentMethod: val })
                }
              >
                <SelectTrigger id="subscription-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Virement bancaire</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="cash">Especes</SelectItem>
                  <SelectItem value="card">Carte bancaire</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="subscription-notes">Notes</Label>
              <Input
                id="subscription-notes"
                value={subscriptionForm.notes}
                onChange={(e) => setSubscriptionForm({ ...subscriptionForm, notes: e.target.value })}
                placeholder="Notes supplementaires"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateSubscriptionModal(false)}>
              Annuler
            </Button>
            <Button onClick={onCreateSubscription} disabled={isCreatingSubscription}>
              {isCreatingSubscription && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Creer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditSubscriptionModal} onOpenChange={setShowEditSubscriptionModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifier la cotisation</DialogTitle>
            <DialogDescription>Mettez a jour les details de la cotisation</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-subscription-name">Nom Adherent *</Label>
                <Input
                  id="edit-subscription-name"
                  value={editSubscriptionForm.memberName}
                  onChange={(e) =>
                    setEditSubscriptionForm({
                      ...editSubscriptionForm,
                      memberName: e.target.value,
                    })
                  }
                  placeholder="Ex: Jean Dupont"
                />
              </div>
              <div>
                <Label htmlFor="edit-subscription-email">Email *</Label>
                <Input
                  id="edit-subscription-email"
                  type="email"
                  value={editSubscriptionForm.memberEmail}
                  onChange={(e) =>
                    setEditSubscriptionForm({
                      ...editSubscriptionForm,
                      memberEmail: e.target.value,
                    })
                  }
                  placeholder="Ex: jean@exemple.fr"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-subscription-type">Type de Cotisation *</Label>
                <Select
                  value={editSubscriptionForm.subscriptionType}
                  onValueChange={(val) =>
                    setEditSubscriptionForm({
                      ...editSubscriptionForm,
                      subscriptionType: toSubscriptionKind(val),
                    })
                  }
                >
                  <SelectTrigger id="edit-subscription-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="adherent">Adherent</SelectItem>
                    <SelectItem value="parrain">Parrain</SelectItem>
                    <SelectItem value="bienfaiteur">Bienfaiteur</SelectItem>
                    <SelectItem value="autre">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-subscription-amount">Montant *</Label>
                <Input
                  id="edit-subscription-amount"
                  type="number"
                  step="0.01"
                  value={editSubscriptionForm.amount}
                  onChange={(e) =>
                    setEditSubscriptionForm({ ...editSubscriptionForm, amount: e.target.value })
                  }
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-subscription-duration">Duree *</Label>
                <Select
                  value={editSubscriptionForm.durationType}
                  onValueChange={(val) =>
                    setEditSubscriptionForm({
                      ...editSubscriptionForm,
                      durationType: toSubscriptionDuration(val),
                    })
                  }
                >
                  <SelectTrigger id="edit-subscription-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensuel</SelectItem>
                    <SelectItem value="quarterly">Trimestriel</SelectItem>
                    <SelectItem value="yearly">Annuel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-subscription-date">Date de Paiement *</Label>
                <Input
                  id="edit-subscription-date"
                  type="date"
                  value={editSubscriptionForm.paymentDate}
                  onChange={(e) =>
                    setEditSubscriptionForm({
                      ...editSubscriptionForm,
                      paymentDate: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="edit-subscription-method">Mode de Paiement</Label>
              <Select
                value={editSubscriptionForm.paymentMethod}
                onValueChange={(val) =>
                  setEditSubscriptionForm({ ...editSubscriptionForm, paymentMethod: val })
                }
              >
                <SelectTrigger id="edit-subscription-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Virement bancaire</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="cash">Especes</SelectItem>
                  <SelectItem value="card">Carte bancaire</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-subscription-notes">Notes</Label>
              <Input
                id="edit-subscription-notes"
                value={editSubscriptionForm.notes}
                onChange={(e) =>
                  setEditSubscriptionForm({ ...editSubscriptionForm, notes: e.target.value })
                }
                placeholder="Notes supplementaires"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditSubscriptionModal(false);
                setSelectedSubscription(null);
                resetEditSubscriptionForm();
              }}
            >
              Annuler
            </Button>
            <Button onClick={onSaveEditSubscription} disabled={isUpdatingSubscription}>
              {isUpdatingSubscription && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Sauvegarder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showDeleteSubscriptionConfirmDialog}
        onOpenChange={setShowDeleteSubscriptionConfirmDialog}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Supprimer la cotisation</DialogTitle>
            <DialogDescription>
              Etes-vous sur de vouloir supprimer cette cotisation ? Cette action ne peut pas etre
              annulee.
            </DialogDescription>
          </DialogHeader>
          {selectedSubscription && (
            <div className="bg-muted p-3 rounded-md space-y-2">
              <p className="text-sm">
                <span className="font-medium">Adherent:</span> {selectedSubscription.memberName}
              </p>
              <p className="text-sm">
                <span className="font-medium">Type:</span>{' '}
                {getSubscriptionTypeLabel(selectedSubscription.subscriptionType)}
              </p>
              <p className="text-sm">
                <span className="font-medium">Montant:</span>{' '}
                {formatCurrency(selectedSubscription.amountInCents / 100)}
              </p>
              <p className="text-sm">
                <span className="font-medium">Status:</span>{' '}
                {getStatusLabel(selectedSubscription.status)}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteSubscriptionConfirmDialog(false);
                setSelectedSubscription(null);
              }}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={onConfirmDeleteSubscription}
              disabled={isDeletingSubscription}
            >
              {isDeletingSubscription && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
