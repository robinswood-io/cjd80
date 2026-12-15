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
  toBudgetPeriod,
  type Budget,
  type BudgetFormState,
  type EditBudgetFormState,
  type Expense,
  type ExpenseFormState,
} from './financial-types';

interface FinancialBudgetExpenseDialogsProps {
  currentYear: number;
  showBudgetModal: boolean;
  setShowBudgetModal: (open: boolean) => void;
  budgetForm: BudgetFormState;
  setBudgetForm: (form: BudgetFormState) => void;
  onCreateBudget: () => void;
  isCreatingBudget: boolean;
  showEditBudgetModal: boolean;
  setShowEditBudgetModal: (open: boolean) => void;
  editBudgetForm: EditBudgetFormState;
  setEditBudgetForm: (form: EditBudgetFormState) => void;
  onSaveEditBudget: () => void;
  isUpdatingBudget: boolean;
  showBudgetDeleteConfirmDialog: boolean;
  setShowBudgetDeleteConfirmDialog: (open: boolean) => void;
  selectedBudget: Budget | null;
  onConfirmBudgetDelete: () => void;
  isDeletingBudget: boolean;
  showExpenseModal: boolean;
  setShowExpenseModal: (open: boolean) => void;
  expenseForm: ExpenseFormState;
  setExpenseForm: (form: ExpenseFormState) => void;
  onCreateExpense: () => void;
  isCreatingExpense: boolean;
  showEditExpenseModal: boolean;
  setShowEditExpenseModal: (open: boolean) => void;
  editExpenseForm: ExpenseFormState;
  setEditExpenseForm: (form: ExpenseFormState) => void;
  selectedExpense: Expense | null;
  setSelectedExpense: (expense: Expense | null) => void;
  resetEditExpenseForm: () => void;
  onSaveEditExpense: () => void;
  isUpdatingExpense: boolean;
  showDeleteConfirmDialog: boolean;
  setShowDeleteConfirmDialog: (open: boolean) => void;
  onConfirmDeleteExpense: () => void;
  isDeletingExpense: boolean;
}

export function FinancialBudgetExpenseDialogs({
  currentYear,
  showBudgetModal,
  setShowBudgetModal,
  budgetForm,
  setBudgetForm,
  onCreateBudget,
  isCreatingBudget,
  showEditBudgetModal,
  setShowEditBudgetModal,
  editBudgetForm,
  setEditBudgetForm,
  onSaveEditBudget,
  isUpdatingBudget,
  showBudgetDeleteConfirmDialog,
  setShowBudgetDeleteConfirmDialog,
  selectedBudget,
  onConfirmBudgetDelete,
  isDeletingBudget,
  showExpenseModal,
  setShowExpenseModal,
  expenseForm,
  setExpenseForm,
  onCreateExpense,
  isCreatingExpense,
  showEditExpenseModal,
  setShowEditExpenseModal,
  editExpenseForm,
  setEditExpenseForm,
  selectedExpense,
  setSelectedExpense,
  resetEditExpenseForm,
  onSaveEditExpense,
  isUpdatingExpense,
  showDeleteConfirmDialog,
  setShowDeleteConfirmDialog,
  onConfirmDeleteExpense,
  isDeletingExpense,
}: FinancialBudgetExpenseDialogsProps) {
  return (
    <>
      <Dialog open={showBudgetModal} onOpenChange={setShowBudgetModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Creer un budget</DialogTitle>
            <DialogDescription>
              Definissez un nouveau budget pour l'association
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="budget-name">Nom du budget *</Label>
              <Input
                id="budget-name"
                value={budgetForm.name}
                onChange={(e) => setBudgetForm({ ...budgetForm, name: e.target.value })}
                placeholder="Ex: Evenements Q1"
              />
            </div>
            <div>
              <Label htmlFor="budget-category">Categorie</Label>
              <Input
                id="budget-category"
                value={budgetForm.category}
                onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
                placeholder="Ex: Evenements"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="budget-amount">Montant *</Label>
                <Input
                  id="budget-amount"
                  type="number"
                  step="0.01"
                  value={budgetForm.amount}
                  onChange={(e) => setBudgetForm({ ...budgetForm, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="budget-year">Annee</Label>
                <Select
                  value={budgetForm.year.toString()}
                  onValueChange={(val) =>
                    setBudgetForm({ ...budgetForm, year: Number.parseInt(val, 10) })
                  }
                >
                  <SelectTrigger id="budget-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[currentYear - 1, currentYear, currentYear + 1].map((year) => (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="budget-period">Periode</Label>
              <Select
                value={budgetForm.period}
                onValueChange={(val) => setBudgetForm({ ...budgetForm, period: toBudgetPeriod(val) })}
              >
                <SelectTrigger id="budget-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="year">Annuel</SelectItem>
                  <SelectItem value="quarter">Trimestriel</SelectItem>
                  <SelectItem value="month">Mensuel</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBudgetModal(false)}>
              Annuler
            </Button>
            <Button onClick={onCreateBudget} disabled={isCreatingBudget}>
              {isCreatingBudget && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Creer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditBudgetModal} onOpenChange={setShowEditBudgetModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier le budget</DialogTitle>
            <DialogDescription>
              Mettez a jour les details du budget
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-budget-name">Nom du budget *</Label>
              <Input
                id="edit-budget-name"
                value={editBudgetForm.name}
                onChange={(e) => setEditBudgetForm({ ...editBudgetForm, name: e.target.value })}
                placeholder="Ex: Evenements Q1"
              />
            </div>
            <div>
              <Label htmlFor="edit-budget-category">Categorie</Label>
              <Input
                id="edit-budget-category"
                value={editBudgetForm.category}
                onChange={(e) => setEditBudgetForm({ ...editBudgetForm, category: e.target.value })}
                placeholder="Ex: Evenements"
              />
            </div>
            <div>
              <Label htmlFor="edit-budget-amount">Montant *</Label>
              <Input
                id="edit-budget-amount"
                type="number"
                step="0.01"
                value={editBudgetForm.amount}
                onChange={(e) => setEditBudgetForm({ ...editBudgetForm, amount: e.target.value })}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label htmlFor="edit-budget-period">Periode</Label>
              <Select
                value={editBudgetForm.period}
                onValueChange={(val) =>
                  setEditBudgetForm({ ...editBudgetForm, period: toBudgetPeriod(val) })
                }
              >
                <SelectTrigger id="edit-budget-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="year">Annuel</SelectItem>
                  <SelectItem value="quarter">Trimestriel</SelectItem>
                  <SelectItem value="month">Mensuel</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditBudgetModal(false)}>
              Annuler
            </Button>
            <Button onClick={onSaveEditBudget} disabled={isUpdatingBudget}>
              {isUpdatingBudget && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showBudgetDeleteConfirmDialog} onOpenChange={setShowBudgetDeleteConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Etes-vous sur de vouloir supprimer le budget "{selectedBudget?.name}" ? Cette action
              est irreversible.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBudgetDeleteConfirmDialog(false)}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={onConfirmBudgetDelete} disabled={isDeletingBudget}>
              {isDeletingBudget && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showExpenseModal} onOpenChange={setShowExpenseModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enregistrer une depense</DialogTitle>
            <DialogDescription>
              Ajoutez une nouvelle depense
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="expense-description">Description *</Label>
              <Input
                id="expense-description"
                value={expenseForm.description}
                onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                placeholder="Ex: Location salle"
              />
            </div>
            <div>
              <Label htmlFor="expense-category">Categorie</Label>
              <Input
                id="expense-category"
                value={expenseForm.category}
                onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                placeholder="Ex: Evenements"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="expense-amount">Montant *</Label>
                <Input
                  id="expense-amount"
                  type="number"
                  step="0.01"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="expense-date">Date</Label>
                <Input
                  id="expense-date"
                  type="date"
                  value={expenseForm.date}
                  onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExpenseModal(false)}>
              Annuler
            </Button>
            <Button onClick={onCreateExpense} disabled={isCreatingExpense}>
              {isCreatingExpense && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditExpenseModal} onOpenChange={setShowEditExpenseModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier la depense</DialogTitle>
            <DialogDescription>
              Mettez a jour les informations de la depense
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-expense-description">Description *</Label>
              <Input
                id="edit-expense-description"
                value={editExpenseForm.description}
                onChange={(e) =>
                  setEditExpenseForm({ ...editExpenseForm, description: e.target.value })
                }
                placeholder="Ex: Location salle"
              />
            </div>
            <div>
              <Label htmlFor="edit-expense-category">Categorie</Label>
              <Input
                id="edit-expense-category"
                value={editExpenseForm.category}
                onChange={(e) =>
                  setEditExpenseForm({ ...editExpenseForm, category: e.target.value })
                }
                placeholder="Ex: Evenements"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-expense-amount">Montant *</Label>
                <Input
                  id="edit-expense-amount"
                  type="number"
                  step="0.01"
                  value={editExpenseForm.amount}
                  onChange={(e) =>
                    setEditExpenseForm({ ...editExpenseForm, amount: e.target.value })
                  }
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="edit-expense-date">Date</Label>
                <Input
                  id="edit-expense-date"
                  type="date"
                  value={editExpenseForm.date}
                  onChange={(e) => setEditExpenseForm({ ...editExpenseForm, date: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditExpenseModal(false);
                setSelectedExpense(null);
                resetEditExpenseForm();
              }}
            >
              Annuler
            </Button>
            <Button onClick={onSaveEditExpense} disabled={isUpdatingExpense}>
              {isUpdatingExpense && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Sauvegarder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteConfirmDialog} onOpenChange={setShowDeleteConfirmDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Supprimer la depense</DialogTitle>
            <DialogDescription>
              Etes-vous sur de vouloir supprimer cette depense ? Cette action ne peut pas etre
              annulee.
            </DialogDescription>
          </DialogHeader>
          {selectedExpense && (
            <div className="bg-muted p-3 rounded-md space-y-2">
              <p className="text-sm">
                <span className="font-medium">Description:</span> {selectedExpense.description}
              </p>
              <p className="text-sm">
                <span className="font-medium">Montant:</span>{' '}
                {formatCurrency(selectedExpense.amount)}
              </p>
              <p className="text-sm">
                <span className="font-medium">Date:</span>{' '}
                {new Date(selectedExpense.date).toLocaleDateString('fr-FR')}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteConfirmDialog(false);
                setSelectedExpense(null);
              }}
            >
              Annuler
            </Button>
            <Button variant="destructive" onClick={onConfirmDeleteExpense} disabled={isDeletingExpense}>
              {isDeletingExpense && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
