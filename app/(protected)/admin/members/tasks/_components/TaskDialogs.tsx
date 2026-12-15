'use client';

import type { Dispatch, SetStateAction } from 'react';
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
import { MemberSearchSelect } from '@/components/ui/member-search-select';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  toTaskStatus,
  toTaskType,
  type CreateTaskFormData,
  type EditTaskFormData,
  type Member,
  type MemberTask,
} from './tasks-types';

interface TaskDialogsProps {
  allMembers: Member[];
  createDialogOpen: boolean;
  setCreateDialogOpen: (open: boolean) => void;
  createFormData: CreateTaskFormData;
  setCreateFormData: Dispatch<SetStateAction<CreateTaskFormData>>;
  onCloseCreate: () => void;
  onSaveCreate: () => void;
  isCreating: boolean;
  editDialogOpen: boolean;
  setEditDialogOpen: (open: boolean) => void;
  selectedTask: MemberTask | null;
  editFormData: EditTaskFormData;
  setEditFormData: Dispatch<SetStateAction<EditTaskFormData>>;
  onCloseEdit: () => void;
  onSaveEdit: () => void;
  isUpdating: boolean;
}

export function TaskDialogs({
  allMembers,
  createDialogOpen,
  setCreateDialogOpen,
  createFormData,
  setCreateFormData,
  onCloseCreate,
  onSaveCreate,
  isCreating,
  editDialogOpen,
  setEditDialogOpen,
  selectedTask,
  editFormData,
  setEditFormData,
  onCloseEdit,
  onSaveEdit,
  isUpdating,
}: TaskDialogsProps) {
  const selectedMember = selectedTask
    ? allMembers.find((m) => m.email === selectedTask.memberEmail)
    : undefined;

  return (
    <>
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Créer une tâche</DialogTitle>
            <DialogDescription>
              Créez une nouvelle tâche de suivi pour un membre
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Membre *</Label>
              <MemberSearchSelect
                value={createFormData.memberEmail}
                onValueChange={(value) =>
                  setCreateFormData((prev) => ({ ...prev, memberEmail: value }))
                }
                members={allMembers}
                placeholder="Rechercher un membre..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="create-taskType">Type de tâche</Label>
              <Select
                value={createFormData.taskType}
                onValueChange={(value) =>
                  setCreateFormData((prev) => ({ ...prev, taskType: toTaskType(value) }))
                }
              >
                <SelectTrigger id="create-taskType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="call">Appel</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="meeting">Réunion</SelectItem>
                  <SelectItem value="custom">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="create-dueDate">Date</Label>
                <Input
                  id="create-dueDate"
                  type="date"
                  value={createFormData.dueDate}
                  onChange={(e) =>
                    setCreateFormData((prev) => ({ ...prev, dueDate: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-dueTime">Heure</Label>
                <Input
                  id="create-dueTime"
                  type="time"
                  value={createFormData.dueTime}
                  onChange={(e) =>
                    setCreateFormData((prev) => ({ ...prev, dueTime: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="create-description">Description</Label>
              <Textarea
                id="create-description"
                placeholder="Détails supplémentaires..."
                value={createFormData.description}
                onChange={(e) =>
                  setCreateFormData((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={onCloseCreate} disabled={isCreating}>
              Annuler
            </Button>
            <Button onClick={onSaveCreate} disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Création...
                </>
              ) : (
                'Créer'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Modifier la tâche</DialogTitle>
            <DialogDescription>
              Mettez à jour les informations de la tâche
            </DialogDescription>
          </DialogHeader>

          {selectedTask && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Membre</Label>
                <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                  <div>
                    <div className="text-sm font-medium">
                      {selectedMember
                        ? `${selectedMember.firstName} ${selectedMember.lastName}`
                        : selectedTask.memberEmail}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {selectedTask.memberEmail}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-title">Titre</Label>
                <Input
                  id="edit-title"
                  placeholder="Titre de la tâche"
                  value={editFormData.title}
                  onChange={(e) =>
                    setEditFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  placeholder="Détails supplémentaires..."
                  value={editFormData.description}
                  onChange={(e) =>
                    setEditFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-taskType">Type de tâche</Label>
                <Select
                  value={editFormData.taskType}
                  onValueChange={(value) =>
                    setEditFormData((prev) => ({ ...prev, taskType: toTaskType(value) }))
                  }
                >
                  <SelectTrigger id="edit-taskType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="call">Appel</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="meeting">Réunion</SelectItem>
                    <SelectItem value="custom">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-status">Statut</Label>
                <Select
                  value={editFormData.status}
                  onValueChange={(value) =>
                    setEditFormData((prev) => ({ ...prev, status: toTaskStatus(value) }))
                  }
                >
                  <SelectTrigger id="edit-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">À faire</SelectItem>
                    <SelectItem value="in_progress">En cours</SelectItem>
                    <SelectItem value="completed">Complété</SelectItem>
                    <SelectItem value="cancelled">Annulé</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-dueDate">Échéance</Label>
                <Input
                  id="edit-dueDate"
                  type="date"
                  value={editFormData.dueDate}
                  onChange={(e) =>
                    setEditFormData((prev) => ({ ...prev, dueDate: e.target.value }))
                  }
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={onCloseEdit} disabled={isUpdating}>
              Annuler
            </Button>
            <Button onClick={onSaveEdit} disabled={isUpdating}>
              {isUpdating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Mise à jour...
                </>
              ) : (
                'Enregistrer'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
