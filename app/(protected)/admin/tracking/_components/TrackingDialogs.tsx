'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import {
  isAlertSeverity,
  isAlertType,
  isEntityType,
  isMetricType,
  type AlertFormState,
  type MetricFormState,
} from './tracking-types';

interface MetricDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  metricForm: MetricFormState;
  setMetricForm: Dispatch<SetStateAction<MetricFormState>>;
  onSubmit: () => Promise<void>;
  isSubmitting: boolean;
}

export function TrackingMetricDialog({
  open,
  onOpenChange,
  metricForm,
  setMetricForm,
  onSubmit,
  isSubmitting,
}: MetricDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Nouvelle métrique</DialogTitle>
          <DialogDescription>Ajoutez une métrique manuelle pour un membre ou mécène.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="metricName">Nom</Label>
            <Input
              id="metricName"
              name="name"
              placeholder="Nom"
              value={metricForm.name}
              onChange={(event) => setMetricForm((prev) => ({ ...prev, name: event.target.value }))}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="metricEntityType">Type d&apos;entité</Label>
            <select
              id="metricEntityType"
              value={metricForm.entityType}
              onChange={(event) => {
                const value = event.target.value;
                if (isEntityType(value)) setMetricForm((prev) => ({ ...prev, entityType: value }));
              }}
              className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              data-testid="entityType-select"
            >
              <option value="member">Membre</option>
              <option value="patron">Mécène</option>
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="metricEntityId">ID entité</Label>
            <Input
              id="metricEntityId"
              value={metricForm.entityId}
              onChange={(event) => setMetricForm((prev) => ({ ...prev, entityId: event.target.value }))}
              placeholder="uuid-..."
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="metricEntityEmail">Email entité</Label>
            <Input
              id="metricEntityEmail"
              value={metricForm.entityEmail}
              onChange={(event) => setMetricForm((prev) => ({ ...prev, entityEmail: event.target.value }))}
              placeholder="email@exemple.com"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="metricType">Type de métrique</Label>
            <select
              id="metricType"
              value={metricForm.metricType}
              onChange={(event) => {
                const value = event.target.value;
                if (isMetricType(value)) setMetricForm((prev) => ({ ...prev, metricType: value }));
              }}
              className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="engagement">Engagement</option>
              <option value="activity">Activité</option>
              <option value="contact">Contact</option>
              <option value="conversion">Conversion</option>
              <option value="status_change">Changement de statut</option>
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="metricValue">Valeur</Label>
            <Input
              id="metricValue"
              type="number"
              value={metricForm.metricValue}
              onChange={(event) => setMetricForm((prev) => ({ ...prev, metricValue: event.target.value }))}
              placeholder="0"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={() => void onSubmit()} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Créer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  alertForm: AlertFormState;
  setAlertForm: Dispatch<SetStateAction<AlertFormState>>;
  onSubmit: () => Promise<void>;
  isSubmitting: boolean;
}

export function TrackingAlertDialog({
  open,
  onOpenChange,
  alertForm,
  setAlertForm,
  onSubmit,
  isSubmitting,
}: AlertDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Nouvelle alerte</DialogTitle>
          <DialogDescription>Créer une alerte manuelle pour le suivi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="alertTitle">Titre</Label>
            <Input
              id="alertTitle"
              name="title"
              placeholder="Titre"
              value={alertForm.title}
              onChange={(event) => setAlertForm((prev) => ({ ...prev, title: event.target.value }))}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="alertMessage">Description</Label>
            <Textarea
              id="alertMessage"
              name="description"
              placeholder="Description"
              value={alertForm.message}
              onChange={(event) => setAlertForm((prev) => ({ ...prev, message: event.target.value }))}
              rows={3}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="alertEntityType">Type d&apos;entité</Label>
            <select
              id="alertEntityType"
              value={alertForm.entityType}
              onChange={(event) => {
                const value = event.target.value;
                if (isEntityType(value)) setAlertForm((prev) => ({ ...prev, entityType: value }));
              }}
              className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="member">Membre</option>
              <option value="patron">Mécène</option>
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="alertEntityId">ID entité</Label>
            <Input
              id="alertEntityId"
              value={alertForm.entityId}
              onChange={(event) => setAlertForm((prev) => ({ ...prev, entityId: event.target.value }))}
              placeholder="uuid-..."
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="alertEntityEmail">Email entité</Label>
            <Input
              id="alertEntityEmail"
              value={alertForm.entityEmail}
              onChange={(event) => setAlertForm((prev) => ({ ...prev, entityEmail: event.target.value }))}
              placeholder="email@exemple.com"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="alertType">Type d&apos;alerte</Label>
            <select
              id="alertType"
              value={alertForm.alertType}
              onChange={(event) => {
                const value = event.target.value;
                if (isAlertType(value)) setAlertForm((prev) => ({ ...prev, alertType: value }));
              }}
              className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="stale">Inactivité</option>
              <option value="high_potential">Haut potentiel</option>
              <option value="needs_followup">Besoin de suivi</option>
              <option value="conversion_opportunity">Opportunité</option>
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="alertSeverity">Sévérité</Label>
            <select
              id="alertSeverity"
              value={alertForm.severity}
              onChange={(event) => {
                const value = event.target.value;
                if (isAlertSeverity(value)) setAlertForm((prev) => ({ ...prev, severity: value }));
              }}
              className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              data-testid="severity-select"
            >
              <option value="low">Basse</option>
              <option value="medium">Moyenne</option>
              <option value="high">Haute</option>
              <option value="critical">Critique</option>
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={() => void onSubmit()} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Créer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
