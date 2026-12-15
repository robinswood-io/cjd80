'use client';

import { useState } from 'react';
import {
  DollarSign,
  Download,
  Loader2,
  PieChart as PieChartIcon,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency } from './_components/financial-types';
import { FinancialBudgetExpenseDialogs } from './_components/FinancialBudgetExpenseDialogs';
import { FinancialDashboardTab } from './_components/FinancialDashboardTab';
import { FinancialRevenueDialogs } from './_components/FinancialRevenueDialogs';
import { FinancialRevenuesExpensesTabs } from './_components/FinancialRevenuesExpensesTabs';
import { FinancialSubscriptionDialogs } from './_components/FinancialSubscriptionDialogs';
import { FinancialSubscriptionsTab } from './_components/FinancialSubscriptionsTab';
import { FinancialTypeAssignDialogs } from './_components/FinancialTypeAssignDialogs';
import { useFinancialCore } from './_components/useFinancialCore';
import { useFinancialSubscriptions } from './_components/useFinancialSubscriptions';

export type {
  MemberSubscription,
  SubscriptionStats,
  SubscriptionType,
} from './_components/financial-types';

export default function FinancialDashboardPage() {
  const [currentYear] = useState(() => new Date().getFullYear());
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

  const core = useFinancialCore(selectedYear, currentYear);
  const subs = useFinancialSubscriptions(selectedYear);

  if (core.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard Financier</h1>
          <p className="text-muted-foreground">
            Vue d'ensemble des finances de l'association
          </p>
        </div>
        <div className="flex gap-2">
          <Select
            value={selectedYear.toString()}
            onValueChange={(val) => setSelectedYear(Number.parseInt(val, 10))}
          >
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" title="Exporter">
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Budget Total</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(core.kpiData.totalBudget)}</div>
            <p className="text-xs text-muted-foreground mt-1">Alloue pour {selectedYear}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Depenses</CardTitle>
              <TrendingDown className="h-4 w-4 text-error" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-error-dark">
              {formatCurrency(core.kpiData.totalExpenses)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total depense</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Solde</CardTitle>
              <TrendingUp className="h-4 w-4 text-success" />
            </div>
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${
                core.kpiData.balance >= 0 ? 'text-success-dark' : 'text-error-dark'
              }`}
            >
              {formatCurrency(core.kpiData.balance)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Disponible</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Taux d'utilisation</CardTitle>
              <PieChartIcon className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {core.kpiData.utilizationRate ? `${core.kpiData.utilizationRate.toFixed(1)}%` : '0%'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Budget consomme</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="dashboard" className="space-y-4">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="revenues">Revenus</TabsTrigger>
          <TabsTrigger value="expenses">Depenses</TabsTrigger>
          <TabsTrigger value="cotisations">Cotisations</TabsTrigger>
        </TabsList>

        <FinancialDashboardTab
          selectedYear={selectedYear}
          loadingDashboard={core.loadingDashboard}
          dashboardData={core.dashboardData}
          expensesList={core.expensesList}
          revenuesList={core.revenuesList}
          subscriptionsList={subs.subscriptionsList}
        />

        <FinancialRevenuesExpensesTabs
          selectedYear={selectedYear}
          revenueStats={core.revenueStats}
          revenuesList={core.revenuesList}
          loadingRevenues={core.loadingRevenues}
          onOpenCreateRevenue={() => core.setShowCreateRevenueModal(true)}
          onEditRevenue={core.handleEditRevenue}
          onDeleteRevenue={core.handleDeleteRevenue}
          expensesList={core.expensesList}
          loadingExpenses={core.loadingExpenses}
          onOpenCreateExpense={() => core.setShowExpenseModal(true)}
          onEditExpense={core.handleEditExpense}
          onDeleteExpense={core.handleDeleteExpense}
        />

        <FinancialSubscriptionsTab
          selectedYear={selectedYear}
          subscriptionTypesTab={subs.subscriptionTypesTab}
          setSubscriptionTypesTab={subs.setSubscriptionTypesTab}
          subscriptionStats={subs.subscriptionStats}
          subscriptionStatusFilter={subs.subscriptionStatusFilter}
          setSubscriptionStatusFilter={subs.setSubscriptionStatusFilter}
          filteredSubscriptions={subs.filteredSubscriptions}
          loadingSubscriptions={subs.loadingSubscriptions}
          onOpenAssignModal={() => subs.setShowAssignModal(true)}
          onRenewSubscription={subs.onRenewSubscription}
          onRevokeSubscription={subs.onRevokeSubscription}
          subscriptionTypes={subs.subscriptionTypes}
          loadingTypes={subs.loadingTypes}
          onOpenCreateTypeModal={() => subs.setShowCreateTypeModal(true)}
          onEditType={subs.handleEditType}
          onRequestDeleteType={(type) => {
            subs.setSelectedType(type);
            subs.setShowDeleteTypeConfirmDialog(true);
          }}
        />
      </Tabs>

      <FinancialBudgetExpenseDialogs
        currentYear={currentYear}
        showBudgetModal={core.showBudgetModal}
        setShowBudgetModal={core.setShowBudgetModal}
        budgetForm={core.budgetForm}
        setBudgetForm={core.setBudgetForm}
        onCreateBudget={core.handleCreateBudget}
        isCreatingBudget={core.isCreatingBudget}
        showEditBudgetModal={core.showEditBudgetModal}
        setShowEditBudgetModal={core.setShowEditBudgetModal}
        editBudgetForm={core.editBudgetForm}
        setEditBudgetForm={core.setEditBudgetForm}
        onSaveEditBudget={core.handleSaveEditBudget}
        isUpdatingBudget={core.isUpdatingBudget}
        showBudgetDeleteConfirmDialog={core.showBudgetDeleteConfirmDialog}
        setShowBudgetDeleteConfirmDialog={core.setShowBudgetDeleteConfirmDialog}
        selectedBudget={core.selectedBudget}
        onConfirmBudgetDelete={core.handleConfirmBudgetDelete}
        isDeletingBudget={core.isDeletingBudget}
        showExpenseModal={core.showExpenseModal}
        setShowExpenseModal={core.setShowExpenseModal}
        expenseForm={core.expenseForm}
        setExpenseForm={core.setExpenseForm}
        onCreateExpense={core.handleCreateExpense}
        isCreatingExpense={core.isCreatingExpense}
        showEditExpenseModal={core.showEditExpenseModal}
        setShowEditExpenseModal={core.setShowEditExpenseModal}
        editExpenseForm={core.editExpenseForm}
        setEditExpenseForm={core.setEditExpenseForm}
        selectedExpense={core.selectedExpense}
        setSelectedExpense={core.setSelectedExpense}
        resetEditExpenseForm={core.resetEditExpenseForm}
        onSaveEditExpense={core.handleSaveEditExpense}
        isUpdatingExpense={core.isUpdatingExpense}
        showDeleteConfirmDialog={core.showDeleteConfirmDialog}
        setShowDeleteConfirmDialog={core.setShowDeleteConfirmDialog}
        onConfirmDeleteExpense={core.handleConfirmDelete}
        isDeletingExpense={core.isDeletingExpense}
      />

      <FinancialRevenueDialogs
        showCreateRevenueModal={core.showCreateRevenueModal}
        setShowCreateRevenueModal={core.setShowCreateRevenueModal}
        revenueForm={core.revenueForm}
        setRevenueForm={core.setRevenueForm}
        onCreateRevenue={core.handleCreateRevenue}
        isCreatingRevenue={core.isCreatingRevenue}
        showEditRevenueModal={core.showEditRevenueModal}
        setShowEditRevenueModal={core.setShowEditRevenueModal}
        editRevenueForm={core.editRevenueForm}
        setEditRevenueForm={core.setEditRevenueForm}
        selectedRevenue={core.selectedRevenue}
        setSelectedRevenue={core.setSelectedRevenue}
        resetEditRevenueForm={core.resetEditRevenueForm}
        onSaveEditRevenue={core.handleSaveEditRevenue}
        isUpdatingRevenue={core.isUpdatingRevenue}
        showDeleteRevenueConfirmDialog={core.showDeleteRevenueConfirmDialog}
        setShowDeleteRevenueConfirmDialog={core.setShowDeleteRevenueConfirmDialog}
        onConfirmDeleteRevenue={core.handleConfirmDeleteRevenue}
        isDeletingRevenue={core.isDeletingRevenue}
      />

      <FinancialSubscriptionDialogs
        showCreateSubscriptionModal={subs.showCreateSubscriptionModal}
        setShowCreateSubscriptionModal={subs.setShowCreateSubscriptionModal}
        subscriptionForm={subs.subscriptionForm}
        setSubscriptionForm={subs.setSubscriptionForm}
        onCreateSubscription={subs.handleCreateSubscription}
        isCreatingSubscription={subs.isCreatingSubscription}
        showEditSubscriptionModal={subs.showEditSubscriptionModal}
        setShowEditSubscriptionModal={subs.setShowEditSubscriptionModal}
        editSubscriptionForm={subs.editSubscriptionForm}
        setEditSubscriptionForm={subs.setEditSubscriptionForm}
        selectedSubscription={subs.selectedSubscription}
        setSelectedSubscription={subs.setSelectedSubscription}
        resetEditSubscriptionForm={subs.resetEditSubscriptionForm}
        onSaveEditSubscription={subs.handleSaveEditSubscription}
        isUpdatingSubscription={subs.isUpdatingSubscription}
        showDeleteSubscriptionConfirmDialog={subs.showDeleteSubscriptionConfirmDialog}
        setShowDeleteSubscriptionConfirmDialog={subs.setShowDeleteSubscriptionConfirmDialog}
        onConfirmDeleteSubscription={subs.handleConfirmDeleteSubscription}
        isDeletingSubscription={subs.isDeletingSubscription}
      />

      <FinancialTypeAssignDialogs
        showCreateTypeModal={subs.showCreateTypeModal}
        setShowCreateTypeModal={subs.setShowCreateTypeModal}
        typeForm={subs.typeForm}
        setTypeForm={subs.setTypeForm}
        resetTypeForm={subs.resetTypeForm}
        onCreateType={subs.handleCreateType}
        isCreatingType={subs.isCreatingType}
        showEditTypeModal={subs.showEditTypeModal}
        setShowEditTypeModal={subs.setShowEditTypeModal}
        selectedType={subs.selectedType}
        setSelectedType={subs.setSelectedType}
        onSaveEditType={subs.handleSaveEditType}
        isUpdatingType={subs.isUpdatingType}
        showDeleteTypeConfirmDialog={subs.showDeleteTypeConfirmDialog}
        setShowDeleteTypeConfirmDialog={subs.setShowDeleteTypeConfirmDialog}
        onConfirmDeleteType={subs.onDeleteType}
        isDeletingType={subs.isDeletingType}
        showAssignModal={subs.showAssignModal}
        setShowAssignModal={subs.setShowAssignModal}
        activeTypes={subs.activeTypes}
        assignForm={subs.assignForm}
        setAssignForm={subs.setAssignForm}
        resetAssignForm={subs.resetAssignForm}
        onAssign={subs.handleAssign}
        isAssigning={subs.isAssigning}
      />
    </div>
  );
}
