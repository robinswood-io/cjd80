'use client';

import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { ToolCategory, ToolWithCategory } from '@/shared/schema';
import {
  ICON_OPTIONS,
  type CategoryFormData,
  type ToolFormData,
} from './tools-types';

interface ToolDialogsProps {
  categories: ToolCategory[];
  categoryDialogOpen: boolean;
  setCategoryDialogOpen: (open: boolean) => void;
  editingCategory: ToolCategory | null;
  categoryForm: CategoryFormData;
  setCategoryForm: (form: CategoryFormData) => void;
  onCategorySubmit: () => void;
  toolDialogOpen: boolean;
  setToolDialogOpen: (open: boolean) => void;
  editingTool: ToolWithCategory | null;
  toolForm: ToolFormData;
  setToolForm: (form: ToolFormData) => void;
  tagInput: string;
  setTagInput: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  onToolSubmit: () => void;
}

export function ToolDialogs({
  categories,
  categoryDialogOpen,
  setCategoryDialogOpen,
  editingCategory,
  categoryForm,
  setCategoryForm,
  onCategorySubmit,
  toolDialogOpen,
  setToolDialogOpen,
  editingTool,
  toolForm,
  setToolForm,
  tagInput,
  setTagInput,
  onAddTag,
  onRemoveTag,
  onToolSubmit,
}: ToolDialogsProps) {
  return (
    <>
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="cat-name">Nom *</Label>
              <Input
                id="cat-name"
                value={categoryForm.name}
                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                placeholder="Ex: Gestion financière"
              />
            </div>
            <div>
              <Label htmlFor="cat-description">Description</Label>
              <Textarea
                id="cat-description"
                value={categoryForm.description}
                onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                placeholder="Description de la catégorie..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="cat-icon">Icône</Label>
                <Select
                  value={categoryForm.icon}
                  onValueChange={(value) => setCategoryForm({ ...categoryForm, icon: value })}
                >
                  <SelectTrigger id="cat-icon">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map((icon) => (
                      <SelectItem key={icon} value={icon}>
                        {icon}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="cat-color">Couleur</Label>
                <div className="flex gap-2">
                  <Input
                    id="cat-color"
                    type="color"
                    value={categoryForm.color}
                    onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                    className="w-12 h-10 p-1"
                  />
                  <Input
                    aria-label="Code couleur hexadécimal"
                    value={categoryForm.color}
                    onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                    placeholder="#10b981"
                    className="flex-1"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="cat-order">Ordre d&apos;affichage</Label>
                <Input
                  id="cat-order"
                  type="number"
                  value={categoryForm.order}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      order: Number.parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
              </div>
              <div className="flex items-center justify-between pt-6">
                <Label htmlFor="cat-active">Actif</Label>
                <Switch
                  id="cat-active"
                  checked={categoryForm.isActive}
                  onCheckedChange={(checked) =>
                    setCategoryForm({ ...categoryForm, isActive: checked })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCategoryDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={onCategorySubmit} disabled={!categoryForm.name.trim()}>
              {editingCategory ? 'Modifier' : 'Créer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={toolDialogOpen} onOpenChange={setToolDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTool ? "Modifier l'outil" : 'Nouvel outil'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="tool-name">Nom *</Label>
                <Input
                  id="tool-name"
                  value={toolForm.name}
                  onChange={(e) => setToolForm({ ...toolForm, name: e.target.value })}
                  placeholder="Ex: Notion"
                />
              </div>
              <div className="col-span-2">
                <Label htmlFor="tool-description">Description</Label>
                <Textarea
                  id="tool-description"
                  value={toolForm.description}
                  onChange={(e) => setToolForm({ ...toolForm, description: e.target.value })}
                  placeholder="Description de l'outil..."
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="tool-category">Catégorie</Label>
                <Select
                  value={toolForm.categoryId || 'none'}
                  onValueChange={(value) =>
                    setToolForm({ ...toolForm, categoryId: value === 'none' ? null : value })
                  }
                >
                  <SelectTrigger id="tool-category">
                    <SelectValue placeholder="Sélectionner une catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucune catégorie</SelectItem>
                    {categories
                      .filter((c) => c.isActive)
                      .map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="tool-price">Prix</Label>
                <Input
                  id="tool-price"
                  value={toolForm.price}
                  onChange={(e) => setToolForm({ ...toolForm, price: e.target.value })}
                  placeholder="Ex: Gratuit, 10€/mois"
                />
              </div>
              <div className="col-span-2">
                <Label htmlFor="tool-logo">URL du logo</Label>
                <Input
                  id="tool-logo"
                  value={toolForm.logoUrl}
                  onChange={(e) => setToolForm({ ...toolForm, logoUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="col-span-2">
                <Label htmlFor="tool-link">Lien vers l&apos;outil</Label>
                <Input
                  id="tool-link"
                  value={toolForm.link}
                  onChange={(e) => setToolForm({ ...toolForm, link: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="col-span-2">
                <Label htmlFor="tool-tag-input">Tags</Label>
                <div className="flex gap-2 mb-2">
                  <Input
                    id="tool-tag-input"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="Ajouter un tag..."
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onAddTag();
                      }
                    }}
                  />
                  <Button type="button" variant="outline" aria-label="Ajouter le tag" onClick={onAddTag}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {toolForm.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="gap-1">
                      {tag}
                      <button
                        type="button"
                        aria-label={`Supprimer le tag ${tag}`}
                        onClick={() => onRemoveTag(tag)}
                        className="ml-1 hover:text-destructive"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="tool-order">Ordre d&apos;affichage</Label>
                <Input
                  id="tool-order"
                  type="number"
                  value={toolForm.order}
                  onChange={(e) =>
                    setToolForm({
                      ...toolForm,
                      order: Number.parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="tool-featured">Mettre en avant</Label>
                  <Switch
                    id="tool-featured"
                    checked={toolForm.isFeatured}
                    onCheckedChange={(checked) =>
                      setToolForm({ ...toolForm, isFeatured: checked })
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="tool-active">Actif</Label>
                  <Switch
                    id="tool-active"
                    checked={toolForm.isActive}
                    onCheckedChange={(checked) =>
                      setToolForm({ ...toolForm, isActive: checked })
                    }
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToolDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={onToolSubmit} disabled={!toolForm.name.trim()}>
              {editingTool ? 'Modifier' : 'Créer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
