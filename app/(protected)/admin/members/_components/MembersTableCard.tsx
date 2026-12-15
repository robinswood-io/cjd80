'use client';

import type { Dispatch, SetStateAction } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Loader2, Search, UserCheck, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  getStatusBadgeStyles,
  getUnifiedStatus,
  type AdminOption,
  type Member,
} from './members-types';

interface MembersTableCardProps {
  membersOnly: Member[];
  filteredMembers: Member[];
  total: number;
  limit: number;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  statusFilters: Set<string>;
  setStatusFilters: Dispatch<SetStateAction<Set<string>>>;
  search: string;
  setSearch: (value: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (value: string) => void;
  assignedToFilter: string;
  setAssignedToFilter: (value: string) => void;
  adminsList: AdminOption[];
  selectedEmails: string[];
  allSelected: boolean;
  someSelected: boolean;
  onToggleSelectAll: (checked: boolean | 'indeterminate') => void;
  onToggleSelect: (email: string) => void;
  onSelectMemberDetails: (email: string) => void;
  onCopyEmail: (email: string) => Promise<void>;
  onConvertToActive: (email: string) => void;
  isConvertingToActive: boolean;
}

export function MembersTableCard({
  membersOnly,
  filteredMembers,
  total,
  limit,
  page,
  setPage,
  statusFilters,
  setStatusFilters,
  search,
  setSearch,
  departmentFilter,
  setDepartmentFilter,
  assignedToFilter,
  setAssignedToFilter,
  adminsList,
  selectedEmails,
  allSelected,
  someSelected,
  onToggleSelectAll,
  onToggleSelect,
  onSelectMemberDetails,
  onCopyEmail,
  onConvertToActive,
  isConvertingToActive,
}: MembersTableCardProps) {
  const toggleStatusFilter = (statusValue: string) => {
    const newFilters = new Set(statusFilters);
    if (newFilters.has('all')) newFilters.delete('all');
    if (newFilters.has(statusValue)) {
      newFilters.delete(statusValue);
      if (newFilters.size === 0) newFilters.add('all');
    } else {
      newFilters.add(statusValue);
    }
    setStatusFilters(newFilters);
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <Card data-testid="members-list">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Liste des membres</CardTitle>
            <CardDescription>
              {membersOnly.length} membre{membersOnly.length !== 1 ? 's' : ''} (actifs, proposés,
              inactifs) — les prospects sont dans la{' '}
              <a href="/admin/prospects" className="underline text-primary">
                Pipeline CRM
              </a>
            </CardDescription>
          </div>
        </div>

        <div className="flex flex-col gap-4 mt-6">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-muted-foreground">
              Filtrer par statut :
            </span>
            <Button
              variant={statusFilters.has('all') ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilters(new Set(['all']))}
            >
              Tous
            </Button>
            <Button
              variant={
                statusFilters.has('active') && !statusFilters.has('all') ? 'default' : 'outline'
              }
              size="sm"
              onClick={() => toggleStatusFilter('active')}
            >
              <UserCheck className="h-4 w-4 mr-2" />
              Actif
            </Button>
            <Button
              variant={
                statusFilters.has('proposed') && !statusFilters.has('all') ? 'default' : 'outline'
              }
              size="sm"
              onClick={() => toggleStatusFilter('proposed')}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Proposé
            </Button>
            <Button
              variant={
                statusFilters.has('inactive') && !statusFilters.has('all') ? 'default' : 'outline'
              }
              size="sm"
              onClick={() => toggleStatusFilter('inactive')}
            >
              Inactif
            </Button>
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            value={departmentFilter}
            onValueChange={(v) => {
              setDepartmentFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Département" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les depts</SelectItem>
              <SelectItem value="Somme">Somme (80)</SelectItem>
              <SelectItem value="Aisne">Aisne (02)</SelectItem>
              <SelectItem value="Oise">Oise (60)</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={assignedToFilter}
            onValueChange={(v) => {
              setAssignedToFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Responsable" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les responsables</SelectItem>
              {adminsList.map((admin) => (
                <SelectItem key={admin.email} value={admin.email}>
                  {admin.firstName && admin.lastName
                    ? `${admin.firstName} ${admin.lastName}`
                    : admin.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                  onCheckedChange={onToggleSelectAll}
                  aria-label="Sélectionner tout"
                />
              </TableHead>
              <TableHead>Nom</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Ville</TableHead>
              <TableHead>Date 1er contact</TableHead>
              <TableHead>Date RDV</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredMembers.length > 0 ? (
              filteredMembers.map((member) => {
                const unifiedStatus = getUnifiedStatus(member);
                const statusStyles = getStatusBadgeStyles(unifiedStatus);
                const isChecked = selectedEmails.includes(member.email);

                return (
                  <TableRow
                    key={member.email}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => onSelectMemberDetails(member.email)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={() => onToggleSelect(member.email)}
                        aria-label={`Sélectionner ${member.firstName} ${member.lastName}`}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                          {member.firstName?.[0]?.toUpperCase()}
                          {member.lastName?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <span className="font-semibold">
                            {member.firstName} {member.lastName}
                          </span>
                          {member.status === 'proposed' && member.proposedBy && (
                            <p className="text-xs text-muted-foreground">
                              proposé par {member.proposedBy}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell
                      onClick={(e) => e.stopPropagation()}
                      className="cursor-pointer hover:text-primary transition-colors"
                      title="Cliquer pour copier l'email"
                    >
                      <button
                        type="button"
                        className="text-left hover:text-primary transition-colors"
                        onClick={() => void onCopyEmail(member.email)}
                      >
                        {member.email}
                      </button>
                    </TableCell>
                    <TableCell>{member.city || '-'}</TableCell>
                    <TableCell>
                      {member.firstContactDate
                        ? format(new Date(member.firstContactDate), 'dd MMM yyyy', { locale: fr })
                        : '-'}
                    </TableCell>
                    <TableCell>
                      {member.appointmentDate
                        ? format(new Date(member.appointmentDate), 'dd MMM yyyy', { locale: fr })
                        : '-'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`${statusStyles.bg} ${statusStyles.text} ${statusStyles.border}`}
                        data-testid="member-status-badge"
                      >
                        {statusStyles.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {member.status === 'proposed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onConvertToActive(member.email);
                            }}
                            disabled={isConvertingToActive}
                            className="text-success hover:text-success-dark hover:bg-success/10"
                          >
                            {isConvertingToActive ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <UserCheck className="h-4 w-4 mr-1" />
                                Convertir
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  {membersOnly.length > 0
                    ? 'Aucun membre ne correspond aux filtres sélectionnés'
                    : 'Aucun membre trouvé'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Précédent
            </Button>
            <div className="flex items-center px-4 text-sm">
              Page {page} sur {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Suivant
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
