'use client';

import { Plus, Pencil, Trash2, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TabsContent } from '@/components/ui/tabs';
import type { ToolCategory } from '@/shared/schema';

interface ToolCategoriesTabProps {
  categories: ToolCategory[];
  categoriesLoading: boolean;
  onOpenDialog: (category?: ToolCategory) => void;
  onDelete: (category: ToolCategory) => void;
}

export function ToolCategoriesTab({
  categories,
  categoriesLoading,
  onOpenDialog,
  onDelete,
}: ToolCategoriesTabProps) {
  return (
    <TabsContent value="categories" className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => onOpenDialog()}>
          <Plus className="w-4 h-4 mr-2" />
          Ajouter une catégorie
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {categoriesLoading ? (
            <div className="p-8 text-center">Chargement...</div>
          ) : categories.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Aucune catégorie. Cliquez sur &quot;Ajouter une catégorie&quot; pour commencer.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">Ordre</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Icône</TableHead>
                  <TableHead>Couleur</TableHead>
                  <TableHead className="text-center">Actif</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category) => (
                  <TableRow key={category.id} className={!category.isActive ? 'opacity-50' : ''}>
                    <TableCell>
                      <span className="text-muted-foreground">{category.order}</span>
                    </TableCell>
                    <TableCell className="font-medium">{category.name}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {category.description || '-'}
                    </TableCell>
                    <TableCell>{category.icon || '-'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded"
                          style={{ backgroundColor: category.color || '#10b981' }}
                        />
                        <span className="text-xs text-muted-foreground">
                          {category.color}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {category.isActive ? (
                        <Eye className="w-4 h-4 text-success mx-auto" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-muted-foreground/50 mx-auto" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Modifier ${category.name}`}
                          onClick={() => onOpenDialog(category)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          aria-label={`Supprimer ${category.name}`}
                          onClick={() => onDelete(category)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}
