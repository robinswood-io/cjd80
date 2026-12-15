'use client';

import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TabsContent } from '@/components/ui/tabs';
import {
  formatCurrency,
  type Expense,
  type FinancialRevenue,
  type RevenueStats,
} from './financial-types';

interface FinancialRevenuesExpensesTabsProps {
  selectedYear: number;
  revenueStats: RevenueStats | undefined;
  revenuesList: FinancialRevenue[];
  loadingRevenues: boolean;
  onOpenCreateRevenue: () => void;
  onEditRevenue: (revenue: FinancialRevenue) => void;
  onDeleteRevenue: (revenue: FinancialRevenue) => void;
  expensesList: Expense[];
  loadingExpenses: boolean;
  onOpenCreateExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

export function FinancialRevenuesExpensesTabs({
  selectedYear,
  revenueStats,
  revenuesList,
  loadingRevenues,
  onOpenCreateRevenue,
  onEditRevenue,
  onDeleteRevenue,
  expensesList,
  loadingExpenses,
  onOpenCreateExpense,
  onEditExpense,
  onDeleteExpense,
}: FinancialRevenuesExpensesTabsProps) {
  return (
    <>
      <TabsContent value="revenues" className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Revenus</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {formatCurrency((revenueStats?.totalAmount ?? 0) / 100)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Pour {selectedYear}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Nombre de revenus</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{revenuesList.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Revenus enregistres</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Montant moyen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(
                  revenuesList.length > 0
                    ? (revenueStats?.totalAmount ?? 0) / revenuesList.length / 100
                    : 0,
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Par revenu</p>
            </CardContent>
          </Card>
        </div>

        {revenueStats?.topDonors && revenueStats.topDonors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Top Donateurs</CardTitle>
              <CardDescription>
                Les {Math.min(5, revenueStats.topDonors.length)} principales sources de revenus
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {revenueStats.topDonors.slice(0, 5).map((donor, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center py-2 border-b last:border-b-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                        {index + 1}
                      </div>
                      <span className="font-medium">{donor.name}</span>
                    </div>
                    <span className="font-bold text-success">
                      {formatCurrency(donor.total / 100)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Liste des revenus</CardTitle>
                <CardDescription>
                  {revenuesList.length} revenu(s) pour {selectedYear}
                </CardDescription>
              </div>
              <Button onClick={onOpenCreateRevenue}>
                <Plus className="h-4 w-4 mr-2" />
                Nouveau revenu
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loadingRevenues ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {revenuesList.length > 0 ? (
                    revenuesList.map((revenue) => (
                      <TableRow key={revenue.id}>
                        <TableCell>
                          <Badge variant="outline">
                            {revenue.revenueType === 'donation'
                              ? 'Don'
                              : revenue.revenueType === 'grant'
                                ? 'Subvention'
                                : revenue.revenueType === 'sponsorship'
                                  ? 'Sponsoring'
                                  : 'Autre'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{revenue.sourceName}</div>
                          {revenue.sourceContact && (
                            <div className="text-sm text-muted-foreground">
                              {revenue.sourceContact}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-bold text-success">
                          {formatCurrency(revenue.amountInCents / 100)}
                        </TableCell>
                        <TableCell>
                          {new Date(revenue.receivedDate).toLocaleDateString('fr-FR')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Modifier"
                              onClick={() => onEditRevenue(revenue)}
                              className="h-8 w-8"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Supprimer"
                              onClick={() => onDeleteRevenue(revenue)}
                              className="h-8 w-8 text-error hover:text-error-dark hover:bg-error/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        Aucun revenu trouve
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="expenses" className="space-y-4">
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Depenses enregistrees</CardTitle>
                <CardDescription>
                  {expensesList.length} depense(s) pour {selectedYear}
                </CardDescription>
              </div>
              <Button onClick={onOpenCreateExpense}>
                <Plus className="h-4 w-4 mr-2" />
                Nouvelle depense
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loadingExpenses ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead>Categorie</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expensesList.length > 0 ? (
                    expensesList.map((expense) => (
                      <TableRow key={expense.id}>
                        <TableCell className="font-medium">{expense.description}</TableCell>
                        <TableCell>
                          {expense.category ? (
                            <Badge variant="outline">{expense.category}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>{new Date(expense.date).toLocaleDateString('fr-FR')}</TableCell>
                        <TableCell className="text-right text-error-dark font-medium">
                          {formatCurrency(expense.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Modifier"
                              onClick={() => onEditExpense(expense)}
                              className="h-8 w-8"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Supprimer"
                              onClick={() => onDeleteExpense(expense)}
                              className="h-8 w-8 text-error hover:text-error-dark hover:bg-error/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        Aucune depense trouvee
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </>
  );
}
