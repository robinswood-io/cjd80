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
  toRevenueType,
  type FinancialRevenue,
  type RevenueFormState,
} from './financial-types';

interface FinancialRevenueDialogsProps {
  showCreateRevenueModal: boolean;
  setShowCreateRevenueModal: (open: boolean) => void;
  revenueForm: RevenueFormState;
  setRevenueForm: (form: RevenueFormState) => void;
  onCreateRevenue: () => void;
  isCreatingRevenue: boolean;
  showEditRevenueModal: boolean;
  setShowEditRevenueModal: (open: boolean) => void;
  editRevenueForm: RevenueFormState;
  setEditRevenueForm: (form: RevenueFormState) => void;
  selectedRevenue: FinancialRevenue | null;
  setSelectedRevenue: (revenue: FinancialRevenue | null) => void;
  resetEditRevenueForm: () => void;
  onSaveEditRevenue: () => void;
  isUpdatingRevenue: boolean;
  showDeleteRevenueConfirmDialog: boolean;
  setShowDeleteRevenueConfirmDialog: (open: boolean) => void;
  onConfirmDeleteRevenue: () => void;
  isDeletingRevenue: boolean;
}

export function FinancialRevenueDialogs({
  showCreateRevenueModal,
  setShowCreateRevenueModal,
  revenueForm,
  setRevenueForm,
  onCreateRevenue,
  isCreatingRevenue,
  showEditRevenueModal,
  setShowEditRevenueModal,
  editRevenueForm,
  setEditRevenueForm,
  selectedRevenue,
  setSelectedRevenue,
  resetEditRevenueForm,
  onSaveEditRevenue,
  isUpdatingRevenue,
  showDeleteRevenueConfirmDialog,
  setShowDeleteRevenueConfirmDialog,
  onConfirmDeleteRevenue,
  isDeletingRevenue,
}: FinancialRevenueDialogsProps) {
  return (
    <>
      <Dialog open={showCreateRevenueModal} onOpenChange={setShowCreateRevenueModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Enregistrer un revenu</DialogTitle>
            <DialogDescription>
              Ajoutez un nouveau revenu (don, subvention, sponsoring)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="revenue-type">Type de revenu *</Label>
              <Select
                value={revenueForm.revenueType}
                onValueChange={(value) =>
                  setRevenueForm({ ...revenueForm, revenueType: toRevenueType(value) })
                }
              >
                <SelectTrigger id="revenue-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="donation">Don</SelectItem>
                  <SelectItem value="grant">Subvention</SelectItem>
                  <SelectItem value="sponsorship">Sponsoring</SelectItem>
                  <SelectItem value="other">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="revenue-source">Source *</Label>
              <Input
                id="revenue-source"
                value={revenueForm.sourceName}
                onChange={(e) => setRevenueForm({ ...revenueForm, sourceName: e.target.value })}
                placeholder="Ex: Fondation XYZ, Entreprise ABC"
              />
            </div>
            <div>
              <Label htmlFor="revenue-contact">Contact</Label>
              <Input
                id="revenue-contact"
                value={revenueForm.sourceContact}
                onChange={(e) => setRevenueForm({ ...revenueForm, sourceContact: e.target.value })}
                placeholder="Ex: email@exemple.fr"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="revenue-amount">Montant *</Label>
                <Input
                  id="revenue-amount"
                  type="number"
                  step="0.01"
                  value={revenueForm.amount}
                  onChange={(e) => setRevenueForm({ ...revenueForm, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="revenue-date">Date de reception *</Label>
                <Input
                  id="revenue-date"
                  type="date"
                  value={revenueForm.receivedDate}
                  onChange={(e) => setRevenueForm({ ...revenueForm, receivedDate: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="revenue-category">Categorie</Label>
              <Select
                value={revenueForm.categoryId}
                onValueChange={(value) => setRevenueForm({ ...revenueForm, categoryId: value })}
              >
                <SelectTrigger id="revenue-category">
                  <SelectValue placeholder="Sélectionner une catégorie" />
                </SelectTrigger>
                <SelectContent />
              </Select>
            </div>
            <div>
              <Label htmlFor="revenue-payment">Mode de paiement</Label>
              <Select
                value={revenueForm.paymentMethod}
                onValueChange={(value) => setRevenueForm({ ...revenueForm, paymentMethod: value })}
              >
                <SelectTrigger id="revenue-payment">
                  <SelectValue placeholder="Sélectionner un mode de paiement" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="virement">Virement bancaire</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="especes">Especes</SelectItem>
                  <SelectItem value="carte">Carte bancaire</SelectItem>
                  <SelectItem value="autre">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="revenue-notes">Notes</Label>
              <Input
                id="revenue-notes"
                value={revenueForm.notes}
                onChange={(e) => setRevenueForm({ ...revenueForm, notes: e.target.value })}
                placeholder="Notes supplementaires"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateRevenueModal(false)}>
              Annuler
            </Button>
            <Button onClick={onCreateRevenue} disabled={isCreatingRevenue}>
              {isCreatingRevenue && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditRevenueModal} onOpenChange={setShowEditRevenueModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifier le revenu</DialogTitle>
            <DialogDescription>Mettez a jour les informations du revenu</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-revenue-type">Type de revenu *</Label>
              <Select
                value={editRevenueForm.revenueType}
                onValueChange={(value) =>
                  setEditRevenueForm({ ...editRevenueForm, revenueType: toRevenueType(value) })
                }
              >
                <SelectTrigger id="edit-revenue-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="donation">Don</SelectItem>
                  <SelectItem value="grant">Subvention</SelectItem>
                  <SelectItem value="sponsorship">Sponsoring</SelectItem>
                  <SelectItem value="other">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-revenue-source">Source *</Label>
              <Input
                id="edit-revenue-source"
                value={editRevenueForm.sourceName}
                onChange={(e) =>
                  setEditRevenueForm({ ...editRevenueForm, sourceName: e.target.value })
                }
                placeholder="Ex: Fondation XYZ"
              />
            </div>
            <div>
              <Label htmlFor="edit-revenue-contact">Contact</Label>
              <Input
                id="edit-revenue-contact"
                value={editRevenueForm.sourceContact}
                onChange={(e) =>
                  setEditRevenueForm({ ...editRevenueForm, sourceContact: e.target.value })
                }
                placeholder="Ex: email@exemple.fr"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-revenue-amount">Montant *</Label>
                <Input
                  id="edit-revenue-amount"
                  type="number"
                  step="0.01"
                  value={editRevenueForm.amount}
                  onChange={(e) =>
                    setEditRevenueForm({ ...editRevenueForm, amount: e.target.value })
                  }
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="edit-revenue-date">Date de reception *</Label>
                <Input
                  id="edit-revenue-date"
                  type="date"
                  value={editRevenueForm.receivedDate}
                  onChange={(e) =>
                    setEditRevenueForm({ ...editRevenueForm, receivedDate: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="edit-revenue-category">Categorie</Label>
              <Select
                value={editRevenueForm.categoryId}
                onValueChange={(value) =>
                  setEditRevenueForm({ ...editRevenueForm, categoryId: value })
                }
              >
                <SelectTrigger id="edit-revenue-category">
                  <SelectValue placeholder="Sélectionner une catégorie" />
                </SelectTrigger>
                <SelectContent />
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-revenue-payment">Mode de paiement</Label>
              <Select
                value={editRevenueForm.paymentMethod}
                onValueChange={(value) =>
                  setEditRevenueForm({ ...editRevenueForm, paymentMethod: value })
                }
              >
                <SelectTrigger id="edit-revenue-payment">
                  <SelectValue placeholder="Sélectionner un mode de paiement" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="virement">Virement bancaire</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="especes">Especes</SelectItem>
                  <SelectItem value="carte">Carte bancaire</SelectItem>
                  <SelectItem value="autre">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-revenue-notes">Notes</Label>
              <Input
                id="edit-revenue-notes"
                value={editRevenueForm.notes}
                onChange={(e) => setEditRevenueForm({ ...editRevenueForm, notes: e.target.value })}
                placeholder="Notes supplementaires"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditRevenueModal(false);
                setSelectedRevenue(null);
                resetEditRevenueForm();
              }}
            >
              Annuler
            </Button>
            <Button onClick={onSaveEditRevenue} disabled={isUpdatingRevenue}>
              {isUpdatingRevenue && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Sauvegarder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteRevenueConfirmDialog} onOpenChange={setShowDeleteRevenueConfirmDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Supprimer le revenu</DialogTitle>
            <DialogDescription>
              Etes-vous sur de vouloir supprimer ce revenu ? Cette action ne peut pas etre annulee.
            </DialogDescription>
          </DialogHeader>
          {selectedRevenue && (
            <div className="bg-muted p-3 rounded-md space-y-2">
              <p className="text-sm">
                <span className="font-medium">Source:</span> {selectedRevenue.sourceName}
              </p>
              <p className="text-sm">
                <span className="font-medium">Montant:</span>{' '}
                {formatCurrency(selectedRevenue.amountInCents / 100)}
              </p>
              <p className="text-sm">
                <span className="font-medium">Date:</span>{' '}
                {new Date(selectedRevenue.receivedDate).toLocaleDateString('fr-FR')}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteRevenueConfirmDialog(false);
                setSelectedRevenue(null);
              }}
            >
              Annuler
            </Button>
            <Button variant="destructive" onClick={onConfirmDeleteRevenue} disabled={isDeletingRevenue}>
              {isDeletingRevenue && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
