'use client';

import { Download, Loader2, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  formatValue,
  type ResponsesPayload,
  type StatsPayload,
  type SurveyFormDetail,
} from './forms-types';

interface FormDetailTabsProps {
  selectedForm: SurveyFormDetail;
  publicUrl: string;
  stats: StatsPayload | undefined;
  statsLoading: boolean;
  responses: ResponsesPayload | undefined;
  onDownloadCsv: () => void;
  onDeleteResponse: (responseId: string) => void;
  isDeletingResponse: boolean;
}

function getRowId(row: Record<string, unknown>, fallbackIndex: number): string {
  const rawId = row['id'];
  if (typeof rawId === 'string' || typeof rawId === 'number') {
    return String(rawId);
  }
  return `row-${fallbackIndex}`;
}

export function FormDetailTabs({
  selectedForm,
  publicUrl,
  stats,
  statsLoading,
  responses,
  onDownloadCsv,
  onDeleteResponse,
  isDeletingResponse,
}: FormDetailTabsProps) {
  return (
    <Tabs defaultValue="stats" className="space-y-4">
      <TabsList>
        <TabsTrigger value="stats">Graphiques</TabsTrigger>
        <TabsTrigger value="responses">Tableau des réponses</TabsTrigger>
        <TabsTrigger value="questions">Questions</TabsTrigger>
      </TabsList>

      <TabsContent value="stats" className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Réponses</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-bold">{stats?.totalResponses ?? 0}</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Dernière réponse</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {stats?.lastResponseAt ? new Date(stats.lastResponseAt).toLocaleString('fr-FR') : '—'}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Lien public / QR code</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {selectedForm.status === 'published' ? (
                <>
                  <div className="truncate">{publicUrl}</div>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(publicUrl)}`}
                    alt="QR code du formulaire"
                    className="h-28 w-28 rounded border bg-background p-1"
                  />
                </>
              ) : (
                'Non publié'
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Réponses dans le temps</CardTitle>
            <CardDescription>Volume de réponses par jour.</CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ChartContainer
                config={{ count: { label: 'Réponses', color: 'var(--chart-1)' } }}
                className="h-[260px] w-full"
              >
                <LineChart data={stats?.responsesByDay ?? []}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis allowDecimals={false} />
                  <ChartTooltip />
                  <Line
                    dataKey="count"
                    type="monotone"
                    stroke="var(--color-count)"
                    strokeWidth={2}
                    dot
                  />
                </LineChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 xl:grid-cols-2">
          {(stats?.questionSummaries ?? []).map((summary) => (
            <Card key={summary.questionId}>
              <CardHeader>
                <CardTitle className="text-base">{summary.label}</CardTitle>
                <CardDescription>
                  {summary.totalAnswered} réponse(s) exploitable(s)
                </CardDescription>
              </CardHeader>
              <CardContent>
                {summary.options ? (
                  <ChartContainer
                    config={{ count: { label: 'Réponses', color: 'var(--chart-2)' } }}
                    className="h-[260px] w-full"
                  >
                    <BarChart data={summary.options}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                      <YAxis allowDecimals={false} />
                      <ChartTooltip />
                      <Bar dataKey="count" fill="var(--color-count)" radius={6} />
                    </BarChart>
                  </ChartContainer>
                ) : summary.numeric ? (
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg bg-muted p-3">
                      <div className="text-xs text-muted-foreground">Moyenne</div>
                      <div className="text-2xl font-bold">{summary.numeric.average}</div>
                    </div>
                    <div className="rounded-lg bg-muted p-3">
                      <div className="text-xs text-muted-foreground">Min</div>
                      <div className="text-2xl font-bold">{summary.numeric.min ?? '—'}</div>
                    </div>
                    <div className="rounded-lg bg-muted p-3">
                      <div className="text-xs text-muted-foreground">Max</div>
                      <div className="text-2xl font-bold">{summary.numeric.max ?? '—'}</div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(summary.samples ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">Pas encore de réponse.</p>
                    ) : (
                      summary.samples?.map((sample, index) => (
                        <div key={index} className="rounded-lg border p-2 text-sm">
                          {sample}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="responses">
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Réponses structurées</CardTitle>
                <CardDescription>
                  Chaque colonne correspond à une question du formulaire.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                onClick={onDownloadCsv}
                disabled={!responses?.rows.length}
              >
                <Download className="mr-2 h-4 w-4" /> Export CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {(responses?.columns ?? []).map((column) => (
                    <TableHead key={column.key}>{column.label}</TableHead>
                  ))}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(responses?.rows ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={Math.max(2, (responses?.columns.length ?? 1) + 1)}
                      className="text-center text-muted-foreground"
                    >
                      Aucune réponse.
                    </TableCell>
                  </TableRow>
                ) : (
                  responses?.rows.map((row, rowIndex) => {
                    const rowId = getRowId(row, rowIndex);
                    return (
                      <TableRow key={rowId}>
                        {responses.columns.map((column) => (
                          <TableCell key={column.key}>{formatValue(row[column.key])}</TableCell>
                        ))}
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onDeleteResponse(rowId)}
                            disabled={isDeletingResponse}
                            aria-label="Supprimer la réponse"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="questions">
        <Card>
          <CardHeader>
            <CardTitle>Questions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedForm.questions.map((question, index) => (
              <div key={question.id ?? index} className="rounded-lg border p-3">
                <div className="font-medium">
                  {index + 1}. {question.label}
                </div>
                <div className="text-sm text-muted-foreground">
                  {question.type} · {question.required ? 'obligatoire' : 'facultative'}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
