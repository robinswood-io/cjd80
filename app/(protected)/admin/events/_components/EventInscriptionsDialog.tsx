'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Event, Inscription } from './events-types';

interface EventInscriptionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedEvent: Event | null;
  inscriptions: Inscription[] | undefined;
}

export function EventInscriptionsDialog({
  open,
  onOpenChange,
  selectedEvent,
  inscriptions,
}: EventInscriptionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Inscriptions - {selectedEvent?.title}</DialogTitle>
          <DialogDescription>
            {Array.isArray(inscriptions) ? inscriptions.length : 0} inscription(s)
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[400px] overflow-y-auto">
          {Array.isArray(inscriptions) && inscriptions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Entreprise</TableHead>
                  <TableHead>Téléphone</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inscriptions.map((inscription) => (
                  <TableRow key={inscription.id}>
                    <TableCell className="font-medium">{inscription.name}</TableCell>
                    <TableCell>{inscription.email}</TableCell>
                    <TableCell>{inscription.company || '-'}</TableCell>
                    <TableCell>{inscription.phone || '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(inscription.createdAt).toLocaleDateString('fr-FR')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              Aucune inscription pour le moment
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
