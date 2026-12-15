'use client';

import { Loader2, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DEFAULT_COLORS,
  getTagAssignmentsCount,
  type MemberTag,
  type TagFormData,
} from './members-types';

interface MembersTagsDialogsProps {
  tagsDialogOpen: boolean;
  setTagsDialogOpen: (open: boolean) => void;
  tags: MemberTag[];
  isLoadingTags: boolean;
  onOpenCreateTag: () => void;
  onOpenEditTag: (tag: MemberTag) => void;
  onOpenDeleteTag: (tag: MemberTag) => void;
  tagFormDialogOpen: boolean;
  setTagFormDialogOpen: (open: boolean) => void;
  editingTag: MemberTag | null;
  tagFormData: TagFormData;
  tagFormErrors: Partial<Record<keyof TagFormData, string | undefined>>;
  onTagInputChange: (field: keyof TagFormData, value: string) => void;
  onResetTagForm: () => void;
  onClearEditingTag: () => void;
  onSubmitTag: () => void;
  isSavingTag: boolean;
  tagAlertOpen: boolean;
  setTagAlertOpen: (open: boolean) => void;
  tagToDelete: MemberTag | null;
  onConfirmDeleteTag: () => void;
  isDeletingTag: boolean;
}

export function MembersTagsDialogs({
  tagsDialogOpen,
  setTagsDialogOpen,
  tags,
  isLoadingTags,
  onOpenCreateTag,
  onOpenEditTag,
  onOpenDeleteTag,
  tagFormDialogOpen,
  setTagFormDialogOpen,
  editingTag,
  tagFormData,
  tagFormErrors,
  onTagInputChange,
  onResetTagForm,
  onClearEditingTag,
  onSubmitTag,
  isSavingTag,
  tagAlertOpen,
  setTagAlertOpen,
  tagToDelete,
  onConfirmDeleteTag,
  isDeletingTag,
}: MembersTagsDialogsProps) {
  const tagToDeleteCount = getTagAssignmentsCount(tagToDelete);

  return (
    <>
      <Dialog open={tagsDialogOpen} onOpenChange={setTagsDialogOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Gestion des Tags
            </DialogTitle>
            <DialogDescription>
              Créez et gérez les tags personnalisés pour les membres
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-muted-foreground">
                {tags.length} tag{tags.length !== 1 ? 's' : ''} disponible
                {tags.length !== 1 ? 's' : ''}
              </p>
              <Button size="sm" onClick={onOpenCreateTag}>
                <Plus className="h-4 w-4 mr-2" />
                Créer un tag
              </Button>
            </div>

            {isLoadingTags && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            )}

            {!isLoadingTags && tags.length === 0 && (
              <div className="text-center py-12">
                <Tag className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">Aucun tag créé pour le moment</p>
                <Button onClick={onOpenCreateTag} variant="outline">
                  <Plus className="mr-2 h-4 w-4" />
                  Créer le premier tag
                </Button>
              </div>
            )}

            {!isLoadingTags && tags.length > 0 && (
              <div className="border rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-1/3">Nom</TableHead>
                      <TableHead className="w-1/3">Couleur</TableHead>
                      <TableHead className="w-1/6">Utilisations</TableHead>
                      <TableHead className="w-1/6 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tags.map((tag) => (
                      <TableRow key={tag.id}>
                        <TableCell className="font-medium">{tag.name}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div
                              className="w-6 h-6 rounded-md border"
                              style={{ backgroundColor: tag.color }}
                              title={tag.color}
                            />
                            <span className="text-sm text-muted-foreground font-mono">
                              {tag.color}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{getTagAssignmentsCount(tag)}</Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Modifier le tag ${tag.name}`}
                            onClick={() => onOpenEditTag(tag)}
                            title="Modifier le tag"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Supprimer le tag ${tag.name}`}
                            onClick={() => onOpenDeleteTag(tag)}
                            title="Supprimer le tag"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTagsDialogOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={tagFormDialogOpen} onOpenChange={setTagFormDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingTag ? 'Modifier le tag' : 'Créer un nouveau tag'}
            </DialogTitle>
            <DialogDescription>
              {editingTag
                ? 'Modifiez les informations du tag'
                : 'Créez un nouveau tag personnalisé pour les membres'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="tag-name" className="flex items-center gap-1">
                Nom du tag <span className="text-destructive">*</span>
              </Label>
              <Input
                id="tag-name"
                name="tag-name"
                placeholder="ex: VIP, Ambassadeur, Contributeur"
                value={tagFormData.name}
                onChange={(e) => onTagInputChange('name', e.target.value)}
                disabled={isSavingTag}
                maxLength={50}
              />
              {tagFormErrors.name && (
                <p className="text-xs text-destructive">{tagFormErrors.name}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {tagFormData.name.length}/50 caractères
              </p>
            </div>

            <div className="grid gap-2">
              <Label className="flex items-center gap-1">
                Couleur du tag <span className="text-destructive">*</span>
              </Label>

              <div className="grid grid-cols-4 gap-3">
                {DEFAULT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Sélectionner la couleur ${color}`}
                    className={`w-12 h-12 rounded-lg border-2 transition-all ${
                      tagFormData.color === color
                        ? 'border-foreground ring-2 ring-ring'
                        : 'border-transparent hover:border-muted-foreground'
                    }`}
                    style={{ backgroundColor: color }}
                    onClick={() => onTagInputChange('color', color)}
                    title={color}
                    disabled={isSavingTag}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Label htmlFor="customColor" className="text-xs">
                  Hex personnalisé:
                </Label>
                <Input
                  id="customColor"
                  type="text"
                  placeholder="#000000"
                  value={tagFormData.color}
                  onChange={(e) => onTagInputChange('color', e.target.value)}
                  disabled={isSavingTag}
                  className="font-mono flex-1"
                  pattern="^#[0-9A-Fa-f]{6}$"
                  maxLength={7}
                />
              </div>

              {tagFormErrors.color && (
                <p className="text-xs text-destructive">{tagFormErrors.color}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="tag-description">Description (optionnel)</Label>
              <Input
                id="tag-description"
                placeholder="ex: Clients très importants"
                value={tagFormData.description}
                onChange={(e) => onTagInputChange('description', e.target.value)}
                disabled={isSavingTag}
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">
                {tagFormData.description.length}/500 caractères
              </p>
            </div>

            <div className="grid gap-2">
              <Label>Prévisualisation</Label>
              <div className="p-4 bg-muted rounded-lg flex items-center gap-2">
                <Badge style={{ backgroundColor: tagFormData.color }} className="text-primary-foreground">
                  {tagFormData.name || 'Tag name'}
                </Badge>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onResetTagForm();
                onClearEditingTag();
                setTagFormDialogOpen(false);
              }}
              disabled={isSavingTag}
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={onSubmitTag}
              disabled={isSavingTag || !tagFormData.name.trim()}
            >
              {isSavingTag && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSavingTag
                ? 'Traitement en cours...'
                : editingTag
                  ? 'Modifier le tag'
                  : 'Créer le tag'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={tagAlertOpen} onOpenChange={setTagAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le tag ?</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer le tag{' '}
              <span className="font-semibold">&quot;{tagToDelete?.name}&quot;</span> ?
              {tagToDeleteCount > 0 ? (
                <>
                  <br />
                  <span className="text-warning-dark">
                    Attention: Ce tag est actuellement assigné à{' '}
                    <span className="font-semibold">{tagToDeleteCount}</span> membre
                    {tagToDeleteCount > 1 ? 's' : ''}.
                  </span>
                </>
              ) : null}
              Cette action ne peut pas être annulée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingTag}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={onConfirmDeleteTag}
              disabled={isDeletingTag}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isDeletingTag && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isDeletingTag ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
