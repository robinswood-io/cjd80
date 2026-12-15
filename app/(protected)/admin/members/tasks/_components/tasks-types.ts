export interface Member {
  email: string;
  firstName: string;
  lastName: string;
  company?: string;
  status: string;
}

export interface MemberTask {
  id: string;
  memberEmail: string;
  title: string;
  description?: string;
  taskType: 'call' | 'email' | 'meeting' | 'custom';
  status: 'todo' | 'in_progress' | 'completed' | 'cancelled';
  dueDate?: string;
  assignedTo?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTaskFormData {
  memberEmail: string;
  taskType: 'call' | 'email' | 'meeting' | 'custom';
  dueDate: string;
  dueTime: string;
  description: string;
}

export interface EditTaskFormData {
  title: string;
  description: string;
  taskType: 'call' | 'email' | 'meeting' | 'custom';
  status: 'todo' | 'in_progress' | 'completed' | 'cancelled';
  dueDate: string;
}

export const statusLabels: Record<MemberTask['status'], string> = {
  todo: 'À faire',
  in_progress: 'En cours',
  completed: 'Complété',
  cancelled: 'Annulé',
};

export const statusColors: Record<MemberTask['status'], string> = {
  todo: 'bg-warning-light text-warning-dark border-warning',
  in_progress: 'bg-info-light text-info-dark border-info',
  completed: 'bg-success/10 text-success-dark border-success/30',
  cancelled: 'bg-muted text-foreground border-border',
};

export const taskTypeLabels: Record<MemberTask['taskType'], string> = {
  call: 'Appel',
  email: 'Email',
  meeting: 'Réunion',
  custom: 'Autre',
};

export type StatusFilter = 'all' | MemberTask['status'];
export type TaskTypeFilter = 'all' | MemberTask['taskType'];

export function toStatusFilter(value: string): StatusFilter {
  switch (value) {
    case 'all':
    case 'todo':
    case 'in_progress':
    case 'completed':
    case 'cancelled':
      return value;
    default:
      return 'all';
  }
}

export function toTaskTypeFilter(value: string): TaskTypeFilter {
  switch (value) {
    case 'all':
    case 'call':
    case 'email':
    case 'meeting':
    case 'custom':
      return value;
    default:
      return 'all';
  }
}

export function toTaskStatus(value: string): MemberTask['status'] {
  switch (value) {
    case 'todo':
    case 'in_progress':
    case 'completed':
    case 'cancelled':
      return value;
    default:
      return 'todo';
  }
}

export function toTaskType(value: string): MemberTask['taskType'] {
  switch (value) {
    case 'call':
    case 'email':
    case 'meeting':
    case 'custom':
      return value;
    default:
      return 'call';
  }
}
