'use client';

import { Loader2, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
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
  CHART_COLORS,
  formatCurrency,
  type DashboardOverview,
  type Expense,
  type FinancialRevenue,
  type MemberSubscription,
} from './financial-types';

interface FinancialDashboardTabProps {
  selectedYear: number;
  loadingDashboard: boolean;
  dashboardData: DashboardOverview | undefined;
  expensesList: Expense[];
  revenuesList: FinancialRevenue[];
  subscriptionsList: MemberSubscription[];
}

export function FinancialDashboardTab({
  selectedYear,
  loadingDashboard,
  dashboardData,
  expensesList,
  revenuesList,
  subscriptionsList,
}: FinancialDashboardTabProps) {
  const revenueBreakdownData = dashboardData
    ? [
        { name: 'Cotisations', value: dashboardData.subscriptions.total / 100 },
        { name: 'Dons', value: dashboardData.revenues.byType.donations / 100 },
        { name: 'Subventions', value: dashboardData.revenues.byType.grants / 100 },
        { name: 'Sponsoring', value: dashboardData.revenues.byType.sponsorships / 100 },
      ].filter((item) => item.value > 0)
    : [];

  const expensesByCategoryData =
    expensesList.length > 0
      ? Object.entries(
          expensesList.reduce((acc: Record<string, number>, expense) => {
            const category = expense.category || 'Non categorise';
            acc[category] = (acc[category] || 0) + expense.amount;
            return acc;
          }, {}),
        ).map(([category, amount]) => ({ category, amount }))
      : [];

  const recentTransactions = [
    ...subscriptionsList.map((sub) => ({
      id: sub.id,
      date: new Date(sub.paymentDate),
      type: 'cotisation' as const,
      description: `${sub.memberName} - ${sub.subscriptionType}`,
      category: 'Cotisation',
      amount: sub.amountInCents / 100,
    })),
    ...revenuesList.map((rev) => ({
      id: rev.id,
      date: new Date(rev.receivedDate),
      type: 'revenu' as const,
      description: `${rev.sourceName} - ${rev.revenueType}`,
      category: rev.revenueType,
      amount: rev.amountInCents / 100,
    })),
    ...expensesList.map((exp) => ({
      id: exp.id,
      date: new Date(exp.date),
      type: 'depense' as const,
      description: exp.description,
      category: exp.category || 'Non categorise',
      amount: -exp.amount,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 20);

  return (
    <TabsContent value="dashboard" className="space-y-4">
      {loadingDashboard ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : dashboardData ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Repartition des revenus</CardTitle>
                <CardDescription>
                  Ventilation par type de revenus pour {selectedYear}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={revenueBreakdownData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => `${entry.name}: ${formatCurrency(entry.value)}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {revenueBreakdownData.map((_entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={CHART_COLORS[index % CHART_COLORS.length] ?? '#22c55e'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) =>
                        formatCurrency(
                          typeof value === 'number'
                            ? value
                            : Number(Array.isArray(value) ? value[0] : (value ?? 0)),
                        )
                      }
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Depenses par categorie</CardTitle>
                <CardDescription>Total des depenses pour {selectedYear}</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={expensesByCategoryData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" />
                    <YAxis />
                    <Tooltip
                      formatter={(value) =>
                        formatCurrency(
                          typeof value === 'number'
                            ? value
                            : Number(Array.isArray(value) ? value[0] : (value ?? 0)),
                        )
                      }
                    />
                    <Legend />
                    <Bar dataKey="amount" fill="#22c55e" name="Montant" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Tresorerie actuelle</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-bold ${dashboardData.treasury.balance >= 0 ? 'text-success-dark' : 'text-error-dark'}`}
                >
                  {formatCurrency(dashboardData.treasury.balance / 100)}
                </div>
                <div className="flex items-center gap-1 mt-1">
                  {dashboardData.treasury.trend === 'up' ? (
                    <TrendingUp className="h-4 w-4 text-success" />
                  ) : dashboardData.treasury.trend === 'down' ? (
                    <TrendingDown className="h-4 w-4 text-error" />
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {dashboardData.treasury.trend === 'up'
                      ? 'En hausse'
                      : dashboardData.treasury.trend === 'down'
                        ? 'En baisse'
                        : 'Stable'}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Cotisations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-success-dark">
                  {formatCurrency(dashboardData.subscriptions.total / 100)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dashboardData.subscriptions.activeMembers} membres actifs
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Autres Revenus</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-success-dark">
                  {formatCurrency(dashboardData.revenues.total / 100)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Dons, subventions, sponsoring
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Depenses</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-error-dark">
                  {formatCurrency(dashboardData.expenses.total / 100)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dashboardData.expenses.count} depense(s)
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Transactions recentes</CardTitle>
              <CardDescription>
                Historique combine des transactions pour {selectedYear}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Categorie</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentTransactions.length > 0 ? (
                    recentTransactions.map((transaction) => (
                      <TableRow key={transaction.id}>
                        <TableCell className="font-medium">
                          {transaction.date.toLocaleDateString('fr-FR')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              transaction.type === 'cotisation'
                                ? 'default'
                                : transaction.type === 'revenu'
                                  ? 'secondary'
                                  : 'destructive'
                            }
                          >
                            {transaction.type === 'cotisation'
                              ? 'Cotisation'
                              : transaction.type === 'revenu'
                                ? 'Revenu'
                                : 'Depense'}
                          </Badge>
                        </TableCell>
                        <TableCell>{transaction.description}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{transaction.category}</Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-medium ${transaction.amount >= 0 ? 'text-success-dark' : 'text-error-dark'}`}
                        >
                          {formatCurrency(transaction.amount)}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        Aucune transaction trouvee
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Aucune donnee disponible pour le dashboard
          </CardContent>
        </Card>
      )}
    </TabsContent>
  );
}
