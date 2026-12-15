'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys, type ApiResponse } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import {
  getTodayIso,
  type Budget,
  type BudgetFormState,
  type BudgetPeriod,
  type BudgetStats,
  type DashboardOverview,
  type EditBudgetFormState,
  type Expense,
  type ExpenseFormState,
  type ExpenseStats,
  type FinancialRevenue,
  type KPIs,
  type RevenueFormState,
  type RevenueStats,
  type RevenueType,
} from './financial-types';

function createInitialExpenseForm(): ExpenseFormState {
  return {
    description: '',
    amount: '',
    category: '',
    date: getTodayIso(),
  };
}

function createInitialRevenueForm(): RevenueFormState {
  return {
    revenueType: 'donation',
    sourceName: '',
    sourceContact: '',
    amount: '',
    categoryId: '',
    receivedDate: getTodayIso(),
    paymentMethod: '',
    receiptUrl: '',
    notes: '',
  };
}

export function useFinancialCore(selectedYear: number, currentYear: number) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showEditBudgetModal, setShowEditBudgetModal] = useState(false);
  const [showEditExpenseModal, setShowEditExpenseModal] = useState(false);
  const [showDeleteConfirmDialog, setShowDeleteConfirmDialog] = useState(false);
  const [showBudgetDeleteConfirmDialog, setShowBudgetDeleteConfirmDialog] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [selectedBudget, setSelectedBudget] = useState<Budget | null>(null);

  const [budgetForm, setBudgetForm] = useState<BudgetFormState>(() => ({
    name: '',
    category: '',
    amount: '',
    period: 'year',
    year: currentYear,
  }));
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState>(createInitialExpenseForm);
  const [editExpenseForm, setEditExpenseForm] = useState<ExpenseFormState>(createInitialExpenseForm);
  const [editBudgetForm, setEditBudgetForm] = useState<EditBudgetFormState>({
    name: '',
    category: '',
    amount: '',
    period: 'year',
  });

  const [showCreateRevenueModal, setShowCreateRevenueModal] = useState(false);
  const [showEditRevenueModal, setShowEditRevenueModal] = useState(false);
  const [showDeleteRevenueConfirmDialog, setShowDeleteRevenueConfirmDialog] = useState(false);
  const [selectedRevenue, setSelectedRevenue] = useState<FinancialRevenue | null>(null);
  const [revenueForm, setRevenueForm] = useState<RevenueFormState>(createInitialRevenueForm);
  const [editRevenueForm, setEditRevenueForm] = useState<RevenueFormState>(createInitialRevenueForm);

  const { isLoading: loadingBudgetStats } = useQuery({
    queryKey: queryKeys.financial.budgetStats({ year: selectedYear }),
    queryFn: () =>
      api.get<ApiResponse<BudgetStats>>('/api/admin/finance/budgets/stats', { year: selectedYear }),
  });

  const { isLoading: loadingExpenseStats } = useQuery({
    queryKey: queryKeys.financial.expenseStats({ year: selectedYear }),
    queryFn: () =>
      api.get<ApiResponse<ExpenseStats>>('/api/admin/finance/expenses/stats', {
        year: selectedYear,
      }),
  });

  useQuery({
    queryKey: queryKeys.financial.budgets({ year: selectedYear }),
    queryFn: () => api.get<Budget[]>('/api/admin/finance/budgets', { year: selectedYear }),
  });

  const { data: expenses, isLoading: loadingExpenses } = useQuery({
    queryKey: queryKeys.financial.expenses({ year: selectedYear }),
    queryFn: () => api.get<Expense[]>('/api/admin/finance/expenses', { year: selectedYear }),
  });

  const { data: kpis, isLoading: loadingKpis } = useQuery({
    queryKey: queryKeys.financial.kpis({ year: selectedYear }),
    queryFn: () =>
      api.get<ApiResponse<KPIs>>('/api/admin/finance/kpis/extended', { year: selectedYear }),
  });

  const { data: revenues, isLoading: loadingRevenues } = useQuery({
    queryKey: ['financial', 'revenues', selectedYear],
    queryFn: () =>
      api.get<FinancialRevenue[]>('/api/admin/finance/revenues', { year: selectedYear }),
  });

  const { data: revenueStatsResponse } = useQuery({
    queryKey: ['financial', 'revenues', 'stats', selectedYear],
    queryFn: () =>
      api.get<ApiResponse<RevenueStats>>('/api/admin/finance/revenues/stats', {
        year: selectedYear,
      }),
  });

  const { data: dashboardOverview, isLoading: loadingDashboard } = useQuery({
    queryKey: ['financial', 'dashboard', 'overview', selectedYear],
    queryFn: () =>
      api.get<ApiResponse<DashboardOverview>>('/api/admin/finance/dashboard/overview', {
        year: selectedYear,
      }),
  });

  const resetBudgetForm = () => {
    setBudgetForm({ name: '', category: '', amount: '', period: 'year', year: currentYear });
  };

  const resetExpenseForm = () => {
    setExpenseForm(createInitialExpenseForm());
  };

  const resetEditExpenseForm = () => {
    setEditExpenseForm(createInitialExpenseForm());
  };

  const resetEditBudgetForm = () => {
    setEditBudgetForm({ name: '', category: '', amount: '', period: 'year' });
  };

  const resetRevenueForm = () => {
    setRevenueForm(createInitialRevenueForm());
  };

  const resetEditRevenueForm = () => {
    setEditRevenueForm(createInitialRevenueForm());
  };

  const createBudgetMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      category: string;
      amountInCents: number;
      period: BudgetPeriod;
      year: number;
    }) => api.post('/api/admin/finance/budgets', payload),
    onSuccess: () => {
      toast({ title: 'Budget cree', description: 'Le budget a ete cree avec succes' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financial.all });
      setShowBudgetModal(false);
      resetBudgetForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const createExpenseMutation = useMutation({
    mutationFn: (payload: {
      description: string;
      amountInCents: number;
      category: string;
      expenseDate: string;
    }) => api.post('/api/admin/finance/expenses', payload),
    onSuccess: () => {
      toast({ title: 'Depense creee', description: 'La depense a ete enregistree avec succes' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financial.all });
      setShowExpenseModal(false);
      resetExpenseForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const updateExpenseMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      description: string;
      amountInCents: number;
      category: string;
      expenseDate: string;
    }) =>
      api.put(`/api/admin/finance/expenses/${payload.id}`, {
        description: payload.description,
        amountInCents: payload.amountInCents,
        category: payload.category,
        expenseDate: payload.expenseDate,
      }),
    onSuccess: () => {
      toast({ title: 'Depense modifiee', description: 'La depense a ete mise a jour avec succes' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financial.all });
      setShowEditExpenseModal(false);
      setSelectedExpense(null);
      resetEditExpenseForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/expenses/${id}`),
    onSuccess: () => {
      toast({ title: 'Depense supprimee', description: 'La depense a ete supprimee avec succes' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financial.all });
      setShowDeleteConfirmDialog(false);
      setSelectedExpense(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const updateBudgetMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      name: string;
      category: string;
      amountInCents: number;
      period: BudgetPeriod;
    }) =>
      api.put(`/api/admin/finance/budgets/${payload.id}`, {
        name: payload.name,
        category: payload.category,
        amountInCents: payload.amountInCents,
        period: payload.period,
      }),
    onSuccess: () => {
      toast({ title: 'Budget modifie', description: 'Le budget a ete mis a jour avec succes' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financial.all });
      setShowEditBudgetModal(false);
      setSelectedBudget(null);
      resetEditBudgetForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const deleteBudgetMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/budgets/${id}`),
    onSuccess: () => {
      toast({ title: 'Budget supprime', description: 'Le budget a ete supprime avec succes' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.financial.all });
      setShowBudgetDeleteConfirmDialog(false);
      setSelectedBudget(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const createRevenueMutation = useMutation({
    mutationFn: (payload: {
      revenueType: RevenueType;
      sourceName: string;
      sourceContact?: string;
      amountInCents: number;
      categoryId?: string;
      receivedDate: string;
      paymentMethod?: string;
      receiptUrl?: string;
      notes?: string;
    }) => api.post('/api/admin/finance/revenues', payload),
    onSuccess: () => {
      toast({ title: 'Revenu cree', description: 'Le revenu a ete enregistre avec succes' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'revenues'] });
      setShowCreateRevenueModal(false);
      resetRevenueForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const updateRevenueMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      revenueType: RevenueType;
      sourceName: string;
      sourceContact?: string;
      amountInCents: number;
      categoryId?: string;
      receivedDate: string;
      paymentMethod?: string;
      receiptUrl?: string;
      notes?: string;
    }) =>
      api.put(`/api/admin/finance/revenues/${payload.id}`, {
        revenueType: payload.revenueType,
        sourceName: payload.sourceName,
        sourceContact: payload.sourceContact,
        amountInCents: payload.amountInCents,
        categoryId: payload.categoryId,
        receivedDate: payload.receivedDate,
        paymentMethod: payload.paymentMethod,
        receiptUrl: payload.receiptUrl,
        notes: payload.notes,
      }),
    onSuccess: () => {
      toast({ title: 'Revenu modifie', description: 'Le revenu a ete mis a jour avec succes' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'revenues'] });
      setShowEditRevenueModal(false);
      setSelectedRevenue(null);
      resetEditRevenueForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const deleteRevenueMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/revenues/${id}`),
    onSuccess: () => {
      toast({ title: 'Revenu supprime', description: 'Le revenu a ete supprime avec succes' });
      void queryClient.invalidateQueries({ queryKey: ['financial', 'revenues'] });
      setShowDeleteRevenueConfirmDialog(false);
      setSelectedRevenue(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const handleCreateBudget = () => {
    if (!budgetForm.name || !budgetForm.amount) {
      toast({
        title: 'Erreur',
        description: 'Le nom et le montant sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    createBudgetMutation.mutate({
      name: budgetForm.name,
      category: budgetForm.category,
      amountInCents: Math.round(Number.parseFloat(budgetForm.amount) * 100),
      period: budgetForm.period,
      year: budgetForm.year,
    });
  };

  const handleSaveEditBudget = () => {
    if (!editBudgetForm.name || !editBudgetForm.amount || !selectedBudget) {
      toast({
        title: 'Erreur',
        description: 'Le nom et le montant sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    updateBudgetMutation.mutate({
      id: selectedBudget.id,
      name: editBudgetForm.name,
      category: editBudgetForm.category,
      amountInCents: Math.round(Number.parseFloat(editBudgetForm.amount) * 100),
      period: editBudgetForm.period,
    });
  };

  const handleConfirmBudgetDelete = () => {
    if (selectedBudget) deleteBudgetMutation.mutate(selectedBudget.id);
  };

  const handleCreateExpense = () => {
    if (!expenseForm.description || !expenseForm.amount) {
      toast({
        title: 'Erreur',
        description: 'La description et le montant sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    createExpenseMutation.mutate({
      description: expenseForm.description,
      amountInCents: Math.round(Number.parseFloat(expenseForm.amount) * 100),
      category: expenseForm.category,
      expenseDate: expenseForm.date,
    });
  };

  const handleEditExpense = (expense: Expense) => {
    setSelectedExpense(expense);
    setEditExpenseForm({
      description: expense.description,
      amount: (expense.amount / 100).toString(),
      category: expense.category || '',
      date: expense.date.split('T')[0] ?? '',
    });
    setShowEditExpenseModal(true);
  };

  const handleSaveEditExpense = () => {
    if (!editExpenseForm.description || !editExpenseForm.amount || !selectedExpense) {
      toast({
        title: 'Erreur',
        description: 'La description et le montant sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    updateExpenseMutation.mutate({
      id: selectedExpense.id,
      description: editExpenseForm.description,
      amountInCents: Math.round(Number.parseFloat(editExpenseForm.amount) * 100),
      category: editExpenseForm.category,
      expenseDate: editExpenseForm.date,
    });
  };

  const handleDeleteExpense = (expense: Expense) => {
    setSelectedExpense(expense);
    setShowDeleteConfirmDialog(true);
  };

  const handleConfirmDelete = () => {
    if (selectedExpense) deleteExpenseMutation.mutate(selectedExpense.id);
  };

  const handleCreateRevenue = () => {
    if (!revenueForm.sourceName || !revenueForm.amount) {
      toast({
        title: 'Erreur',
        description: 'La source et le montant sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    createRevenueMutation.mutate({
      revenueType: revenueForm.revenueType,
      sourceName: revenueForm.sourceName,
      sourceContact: revenueForm.sourceContact,
      amountInCents: Math.round(Number.parseFloat(revenueForm.amount) * 100),
      categoryId: revenueForm.categoryId,
      receivedDate: revenueForm.receivedDate,
      paymentMethod: revenueForm.paymentMethod,
      receiptUrl: revenueForm.receiptUrl,
      notes: revenueForm.notes,
    });
  };

  const handleEditRevenue = (revenue: FinancialRevenue) => {
    setSelectedRevenue(revenue);
    setEditRevenueForm({
      revenueType: revenue.revenueType,
      sourceName: revenue.sourceName,
      sourceContact: revenue.sourceContact || '',
      amount: (revenue.amountInCents / 100).toString(),
      categoryId: revenue.categoryId || '',
      receivedDate: revenue.receivedDate.split('T')[0] ?? '',
      paymentMethod: revenue.paymentMethod || '',
      receiptUrl: revenue.receiptUrl || '',
      notes: revenue.notes || '',
    });
    setShowEditRevenueModal(true);
  };

  const handleSaveEditRevenue = () => {
    if (!editRevenueForm.sourceName || !editRevenueForm.amount || !selectedRevenue) {
      toast({
        title: 'Erreur',
        description: 'La source et le montant sont obligatoires',
        variant: 'destructive',
      });
      return;
    }
    updateRevenueMutation.mutate({
      id: selectedRevenue.id,
      revenueType: editRevenueForm.revenueType,
      sourceName: editRevenueForm.sourceName,
      sourceContact: editRevenueForm.sourceContact,
      amountInCents: Math.round(Number.parseFloat(editRevenueForm.amount) * 100),
      categoryId: editRevenueForm.categoryId,
      receivedDate: editRevenueForm.receivedDate,
      paymentMethod: editRevenueForm.paymentMethod,
      receiptUrl: editRevenueForm.receiptUrl,
      notes: editRevenueForm.notes,
    });
  };

  const handleDeleteRevenue = (revenue: FinancialRevenue) => {
    setSelectedRevenue(revenue);
    setShowDeleteRevenueConfirmDialog(true);
  };

  const handleConfirmDeleteRevenue = () => {
    if (selectedRevenue) deleteRevenueMutation.mutate(selectedRevenue.id);
  };

  return {
    isLoading: loadingBudgetStats || loadingExpenseStats || loadingKpis,
    kpiData:
      kpis && 'data' in kpis
        ? kpis.data
        : { totalBudget: 0, totalExpenses: 0, balance: 0, utilizationRate: 0 },
    expensesList: expenses && Array.isArray(expenses) ? expenses : [],
    loadingExpenses,
    revenuesList: revenues && Array.isArray(revenues) ? revenues : [],
    loadingRevenues,
    revenueStats: revenueStatsResponse?.data,
    dashboardData: dashboardOverview?.data,
    loadingDashboard,
    showBudgetModal,
    setShowBudgetModal,
    showExpenseModal,
    setShowExpenseModal,
    showEditBudgetModal,
    setShowEditBudgetModal,
    showEditExpenseModal,
    setShowEditExpenseModal,
    showDeleteConfirmDialog,
    setShowDeleteConfirmDialog,
    showBudgetDeleteConfirmDialog,
    setShowBudgetDeleteConfirmDialog,
    selectedExpense,
    setSelectedExpense,
    selectedBudget,
    setSelectedBudget,
    budgetForm,
    setBudgetForm,
    expenseForm,
    setExpenseForm,
    editExpenseForm,
    setEditExpenseForm,
    editBudgetForm,
    setEditBudgetForm,
    resetEditExpenseForm,
    showCreateRevenueModal,
    setShowCreateRevenueModal,
    showEditRevenueModal,
    setShowEditRevenueModal,
    showDeleteRevenueConfirmDialog,
    setShowDeleteRevenueConfirmDialog,
    selectedRevenue,
    setSelectedRevenue,
    revenueForm,
    setRevenueForm,
    editRevenueForm,
    setEditRevenueForm,
    resetEditRevenueForm,
    handleCreateBudget,
    handleSaveEditBudget,
    handleConfirmBudgetDelete,
    handleCreateExpense,
    handleEditExpense,
    handleSaveEditExpense,
    handleDeleteExpense,
    handleConfirmDelete,
    handleCreateRevenue,
    handleEditRevenue,
    handleSaveEditRevenue,
    handleDeleteRevenue,
    handleConfirmDeleteRevenue,
    isCreatingBudget: createBudgetMutation.isPending,
    isUpdatingBudget: updateBudgetMutation.isPending,
    isDeletingBudget: deleteBudgetMutation.isPending,
    isCreatingExpense: createExpenseMutation.isPending,
    isUpdatingExpense: updateExpenseMutation.isPending,
    isDeletingExpense: deleteExpenseMutation.isPending,
    isCreatingRevenue: createRevenueMutation.isPending,
    isUpdatingRevenue: updateRevenueMutation.isPending,
    isDeletingRevenue: deleteRevenueMutation.isPending,
  };
}
