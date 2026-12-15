'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Wrench,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  Star,
  StarOff,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import type { ToolCategory, ToolWithCategory } from '@/shared/schema';
import { ToolCategoriesTab } from './_components/ToolCategoriesTab';
import { ToolDialogs } from './_components/ToolDialogs';
import {
  defaultCategoryForm,
  defaultToolForm,
  type CategoryFormData,
  type ToolFormData,
} from './_components/tools-types';

export default function AdminToolsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // State
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [toolDialogOpen, setToolDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ToolCategory | null>(null);
  const [editingTool, setEditingTool] = useState<ToolWithCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryFormData>(defaultCategoryForm);
  const [toolForm, setToolForm] = useState<ToolFormData>(defaultToolForm);
  const [tagInput, setTagInput] = useState('');

  // Queries
  const { data: categories = [], isLoading: categoriesLoading } = useQuery<ToolCategory[]>({
    queryKey: ['/api/admin/tools/categories?includeInactive=true'],
  });

  const { data: tools = [], isLoading: toolsLoading } = useQuery<ToolWithCategory[]>({
    queryKey: ['/api/admin/tools?includeInactive=true'],
  });

  const { data: stats } = useQuery<{ categoriesCount: number; toolsCount: number; featuredCount: number }>({
    queryKey: ['/api/admin/tools/stats'],
  });

  // Category Mutations
  const createCategoryMutation = useMutation({
    mutationFn: async (data: CategoryFormData) => {
      const res = await apiRequest('POST', '/api/admin/tools/categories', data);
      if (!res.ok) throw new Error('Erreur lors de la création');
      const payload: unknown = await res.json();
      return payload;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/categories'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/stats'] });
      setCategoryDialogOpen(false);
      setCategoryForm(defaultCategoryForm);
      toast({ title: 'Catégorie créée' });
    },
    onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CategoryFormData> }) => {
      const res = await apiRequest('PUT', `/api/admin/tools/categories/${id}`, data);
      if (!res.ok) throw new Error('Erreur lors de la modification');
      const payload: unknown = await res.json();
      return payload;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/categories'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools'] });
      setCategoryDialogOpen(false);
      setEditingCategory(null);
      setCategoryForm(defaultCategoryForm);
      toast({ title: 'Catégorie modifiée' });
    },
    onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest('DELETE', `/api/admin/tools/categories/${id}`);
      if (!res.ok) throw new Error('Erreur lors de la suppression');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/categories'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/stats'] });
      toast({ title: 'Catégorie supprimée' });
    },
    onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
  });

  // Tool Mutations
  const createToolMutation = useMutation({
    mutationFn: async (data: ToolFormData) => {
      const res = await apiRequest('POST', '/api/admin/tools', {
        ...data,
        categoryId: data.categoryId || null,
        logoUrl: data.logoUrl || null,
        price: data.price || null,
        link: data.link || null,
      });
      if (!res.ok) throw new Error('Erreur lors de la création');
      const payload: unknown = await res.json();
      return payload;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/stats'] });
      setToolDialogOpen(false);
      setToolForm(defaultToolForm);
      toast({ title: 'Outil créé' });
    },
    onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
  });

  const updateToolMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ToolFormData> }) => {
      const res = await apiRequest('PUT', `/api/admin/tools/${id}`, {
        ...data,
        categoryId: data.categoryId || null,
        logoUrl: data.logoUrl || null,
        price: data.price || null,
        link: data.link || null,
      });
      if (!res.ok) throw new Error('Erreur lors de la modification');
      const payload: unknown = await res.json();
      return payload;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools'] });
      setToolDialogOpen(false);
      setEditingTool(null);
      setToolForm(defaultToolForm);
      toast({ title: 'Outil modifié' });
    },
    onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
  });

  const deleteToolMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest('DELETE', `/api/admin/tools/${id}`);
      if (!res.ok) throw new Error('Erreur lors de la suppression');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/admin/tools/stats'] });
      toast({ title: 'Outil supprimé' });
    },
    onError: () => toast({ title: 'Erreur', variant: 'destructive' }),
  });

  // Handlers
  const openCategoryDialog = (category?: ToolCategory) => {
    if (category) {
      setEditingCategory(category);
      setCategoryForm({
        name: category.name,
        description: category.description || '',
        icon: category.icon || 'Wrench',
        color: category.color || '#10b981',
        order: category.order,
        isActive: category.isActive,
      });
    } else {
      setEditingCategory(null);
      setCategoryForm(defaultCategoryForm);
    }
    setCategoryDialogOpen(true);
  };

  const openToolDialog = (tool?: ToolWithCategory) => {
    if (tool) {
      setEditingTool(tool);
      setToolForm({
        name: tool.name,
        description: tool.description || '',
        categoryId: tool.categoryId,
        logoUrl: tool.logoUrl || '',
        price: tool.price || '',
        link: tool.link || '',
        tags: tool.tags || [],
        isFeatured: tool.isFeatured,
        isActive: tool.isActive,
        order: tool.order,
      });
    } else {
      setEditingTool(null);
      setToolForm(defaultToolForm);
    }
    setToolDialogOpen(true);
  };

  const handleCategorySubmit = () => {
    if (editingCategory) {
      updateCategoryMutation.mutate({ id: editingCategory.id, data: categoryForm });
    } else {
      createCategoryMutation.mutate(categoryForm);
    }
  };

  const handleToolSubmit = () => {
    if (editingTool) {
      updateToolMutation.mutate({ id: editingTool.id, data: toolForm });
    } else {
      createToolMutation.mutate(toolForm);
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !toolForm.tags.includes(tagInput.trim())) {
      setToolForm({ ...toolForm, tags: [...toolForm.tags, tagInput.trim()] });
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setToolForm({ ...toolForm, tags: toolForm.tags.filter((t) => t !== tag) });
  };

  const handleDeleteCategory = (category: ToolCategory) => {
    if (confirm(`Supprimer la catégorie "${category.name}" ? Les outils associés seront décatégorisés.`)) {
      deleteCategoryMutation.mutate(category.id);
    }
  };

  const handleDeleteTool = (tool: ToolWithCategory) => {
    if (confirm(`Supprimer l'outil "${tool.name}" ?`)) {
      deleteToolMutation.mutate(tool.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wrench className="w-6 h-6 text-primary" />
            Outils du Dirigeant
          </h1>
          <p className="text-muted-foreground">
            Gérez les catégories et outils disponibles pour les membres
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Catégories</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.categoriesCount ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Outils</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.toolsCount ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Mis en avant</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats?.featuredCount ?? 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="tools" className="space-y-4">
        <TabsList>
          <TabsTrigger value="tools">Outils</TabsTrigger>
          <TabsTrigger value="categories">Catégories</TabsTrigger>
        </TabsList>

        {/* Tools Tab */}
        <TabsContent value="tools" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => openToolDialog()}>
              <Plus className="w-4 h-4 mr-2" />
              Ajouter un outil
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {toolsLoading ? (
                <div className="p-8 text-center">Chargement...</div>
              ) : tools.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  Aucun outil. Cliquez sur "Ajouter un outil" pour commencer.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Nom</TableHead>
                      <TableHead>Catégorie</TableHead>
                      <TableHead>Prix</TableHead>
                      <TableHead>Tags</TableHead>
                      <TableHead className="text-center">Featured</TableHead>
                      <TableHead className="text-center">Actif</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tools.map((tool) => (
                      <TableRow key={tool.id} className={!tool.isActive ? 'opacity-50' : ''}>
                        <TableCell>
                          {tool.logoUrl ? (
                            <img
                              src={tool.logoUrl}
                              alt={tool.name}
                              className="w-8 h-8 object-contain rounded"
                            />
                          ) : (
                            <div className="w-8 h-8 bg-muted rounded flex items-center justify-center">
                              <Wrench className="w-4 h-4 text-muted-foreground" />
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {tool.name}
                            {tool.link && (
                              <a
                                href={tool.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Ouvrir le lien pour ${tool.name}`}
                              >
                                <ExternalLink className="w-3 h-3 text-muted-foreground hover:text-primary" />
                              </a>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {tool.category ? (
                            <Badge variant="outline">{tool.category.name}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>{tool.price || '-'}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {tool.tags?.slice(0, 3).map((tag) => (
                              <Badge key={tag} variant="secondary" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                            {(tool.tags?.length ?? 0) > 3 && (
                              <Badge variant="secondary" className="text-xs">
                                +{(tool.tags?.length ?? 0) - 3}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {tool.isFeatured ? (
                            <Star className="w-4 h-4 text-warning-dark mx-auto" />
                          ) : (
                            <StarOff className="w-4 h-4 text-muted-foreground/50 mx-auto" />
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {tool.isActive ? (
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
                              aria-label={`Modifier ${tool.name}`}
                              onClick={() => openToolDialog(tool)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              aria-label={`Supprimer ${tool.name}`}
                              onClick={() => handleDeleteTool(tool)}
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

        <ToolCategoriesTab
          categories={categories}
          categoriesLoading={categoriesLoading}
          onOpenDialog={openCategoryDialog}
          onDelete={handleDeleteCategory}
        />
      </Tabs>

      <ToolDialogs
        categories={categories}
        categoryDialogOpen={categoryDialogOpen}
        setCategoryDialogOpen={setCategoryDialogOpen}
        editingCategory={editingCategory}
        categoryForm={categoryForm}
        setCategoryForm={setCategoryForm}
        onCategorySubmit={handleCategorySubmit}
        toolDialogOpen={toolDialogOpen}
        setToolDialogOpen={setToolDialogOpen}
        editingTool={editingTool}
        toolForm={toolForm}
        setToolForm={setToolForm}
        tagInput={tagInput}
        setTagInput={setTagInput}
        onAddTag={addTag}
        onRemoveTag={removeTag}
        onToolSubmit={handleToolSubmit}
      />
    </div>
  );
}
