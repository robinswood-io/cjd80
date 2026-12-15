'use client';

import { Download, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
import { BULK_STATUS_OPTIONS, type SubscriptionTypeOption } from './members-types';

interface MembersBulkControlsProps {
  selectedEmails: string[];
  onClearSelection: () => void;
  onBulkStatus: (status: string) => Promise<void>;
  onBulkExport: () => void;
  bulkDeleteConfirmOpen: boolean;
  setBulkDeleteConfirmOpen: (open: boolean) => void;
  onBulkDelete: () => Promise<void>;
  bulkSubscriptionOpen: boolean;
  setBulkSubscriptionOpen: (open: boolean) => void;
  bulkSubTypeId: string;
  setBulkSubTypeId: (value: string) => void;
  bulkSubStartDate: string;
  setBulkSubStartDate: (value: string) => void;
  bulkSubPayment: string;
  setBulkSubPayment: (value: string) => void;
  subscriptionTypesList: SubscriptionTypeOption[];
  onBulkSubscription: () => Promise<void>;
}

export function MembersBulkControls({
  selectedEmails,
  onClearSelection,
  onBulkStatus,
  onBulkExport,
  bulkDeleteConfirmOpen,
  setBulkDeleteConfirmOpen,
  onBulkDelete,
  bulkSubscriptionOpen,
  setBulkSubscriptionOpen,
  bulkSubTypeId,
  setBulkSubTypeId,
  bulkSubStartDate,
  setBulkSubStartDate,
  bulkSubPayment,
  setBulkSubPayment,
  subscriptionTypesList,
  onBulkSubscription,
}: MembersBulkControlsProps) {
  return (
    <>
      {selectedEmails.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-background border shadow-lg rounded-xl px-4 py-3 flex items-center gap-2 z-50 flex-wrap max-w-[90vw]">
          <span className="text-sm font-semibold text-primary whitespace-nowrap">
            {selectedEmails.length} sélectionné(s)
          </span>
          <div className="h-4 w-px bg-border mx-1" />

          <Select onValueChange={(status) => void onBulkStatus(status)}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="Changer statut" />
            </SelectTrigger>
            <SelectContent>
              {BULK_STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setBulkSubscriptionOpen(true)}
            className="h-8 text-xs"
          >
            Cotisation
          </Button>

          <Button variant="outline" size="sm" onClick={onBulkExport} className="h-8 text-xs">
            <Download className="h-3 w-3 mr-1" />
            CSV
          </Button>

          <Button
            variant="destructive"
            size="sm"
            onClick={() => setBulkDeleteConfirmOpen(true)}
            className="h-8 text-xs"
          >
            <Trash2 className="h-3 w-3 mr-1" />
            Supprimer
          </Button>

          <Button variant="ghost" size="sm" onClick={onClearSelection} className="h-8 text-xs">
            Annuler
          </Button>
        </div>
      )}

      <AlertDialog open={bulkDeleteConfirmOpen} onOpenChange={setBulkDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer {selectedEmails.length} membre(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible. Les {selectedEmails.length} membre(s) sélectionné(s)
              seront définitivement supprimés avec toutes leurs données.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void onBulkDelete()}
            >
              Supprimer {selectedEmails.length} membre(s)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={bulkSubscriptionOpen} onOpenChange={setBulkSubscriptionOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Assigner une cotisation</DialogTitle>
            <DialogDescription>
              Assigner la même cotisation à {selectedEmails.length} membre(s) sélectionné(s)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="bulk-sub-type">Type de cotisation</Label>
              <Select value={bulkSubTypeId} onValueChange={setBulkSubTypeId}>
                <SelectTrigger id="bulk-sub-type">
                  <SelectValue placeholder="Choisir un type..." />
                </SelectTrigger>
                <SelectContent>
                  {subscriptionTypesList.map((st) => (
                    <SelectItem key={st.id} value={st.id}>
                      {st.name} — {(st.amountInCents / 100).toFixed(0)} €/
                      {st.durationType === 'monthly'
                        ? 'mois'
                        : st.durationType === 'quarterly'
                          ? 'trim.'
                          : 'an'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bulk-sub-start">Date de début</Label>
              <Input
                id="bulk-sub-start"
                type="date"
                value={bulkSubStartDate}
                onChange={(e) => setBulkSubStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bulk-sub-payment">Mode de paiement (optionnel)</Label>
              <Select value={bulkSubPayment} onValueChange={setBulkSubPayment}>
                <SelectTrigger id="bulk-sub-payment">
                  <SelectValue placeholder="Laisser vide si non défini" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Espèces</SelectItem>
                  <SelectItem value="check">Chèque</SelectItem>
                  <SelectItem value="bank_transfer">Virement</SelectItem>
                  <SelectItem value="card">Carte</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkSubscriptionOpen(false)}>
              Annuler
            </Button>
            <Button onClick={() => void onBulkSubscription()} disabled={!bulkSubTypeId}>
              Assigner la cotisation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
