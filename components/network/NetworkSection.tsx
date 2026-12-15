'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Network, Plus, X, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface SearchEntity {
  email: string;
  firstName: string;
  lastName: string;
  company?: string | null;
}

export interface PendingConnection {
  email: string;
  type: 'member' | 'patron';
  firstName: string;
  lastName: string;
  company?: string | null;
}

interface LiveConnection {
  id: string;
  connectedEmail: string;
  connectedType: 'member' | 'patron';
  firstName: string;
  lastName: string;
  company?: string | null;
  createdAt: string;
}

interface ControlledProps {
  mode: 'controlled';
  ownerType: 'member' | 'patron';
  value: PendingConnection[];
  onChange: (connections: PendingConnection[]) => void;
}

interface LiveProps {
  mode: 'live';
  ownerEmail: string;
  ownerType: 'member' | 'patron';
}

export type NetworkSectionProps = ControlledProps | LiveProps;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSearchEntity(item: unknown): item is SearchEntity {
  if (!isRecord(item)) return false;
  return (
    typeof item['email'] === 'string' &&
    typeof item['firstName'] === 'string' &&
    typeof item['lastName'] === 'string'
  );
}

function extractSearchEntities(data: unknown): SearchEntity[] {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data.filter(isSearchEntity);
  }
  if (!isRecord(data)) return [];
  const items: unknown = data['items'];
  if (Array.isArray(items)) {
    return items.filter(isSearchEntity);
  }
  const nestedData: unknown = data['data'];
  if (Array.isArray(nestedData)) {
    return nestedData.filter(isSearchEntity);
  }
  return [];
}

export function NetworkSection(props: NetworkSectionProps) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const normalizedSearch = searchTerm.trim();
  const searchEnabled = open && normalizedSearch.length >= 2;
  const membersQuery = useQuery({
    queryKey: ['network-search-members', normalizedSearch],
    queryFn: () => api.get<unknown>('/api/admin/members/search', { search: normalizedSearch, limit: 20 }),
    enabled: searchEnabled,
    staleTime: 60_000,
  });
  const patronsQuery = useQuery({
    queryKey: ['network-search-patrons', normalizedSearch],
    queryFn: () => api.get<unknown>('/api/patrons', { search: normalizedSearch, limit: 20, projection: 'directory' }),
    enabled: searchEnabled,
    staleTime: 60_000,
  });

  const members = extractSearchEntities(membersQuery.data).map(
    (m) => ({ ...m, type: 'member' as const }),
  );
  const patrons = extractSearchEntities(patronsQuery.data).map(
    (p) => ({ ...p, type: 'patron' as const }),
  );
  const entitiesLoading = membersQuery.isLoading || patronsQuery.isLoading;

  const ownerEmail = props.mode === 'live' ? props.ownerEmail : '';

  const connectionsQuery = useQuery<LiveConnection[]>({
    queryKey: ['network-connections', ownerEmail],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: LiveConnection[] }>(
        `/api/network?email=${encodeURIComponent(ownerEmail)}`,
      );
      return Array.isArray(response.data) ? response.data : [];
    },
    enabled: props.mode === 'live' && !!ownerEmail,
    initialData: [] as LiveConnection[],
  });

  const addConnectionMutation = useMutation({
    mutationFn: (entity: SearchEntity & { type: 'member' | 'patron' }) => {
      if (props.mode !== 'live') throw new Error('Not in live mode');
      return api.post('/api/network', {
        ownerEmail: props.ownerEmail,
        ownerType: props.ownerType,
        connectedEmail: entity.email,
        connectedType: entity.type,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['network-connections', ownerEmail] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const removeConnectionMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/network/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['network-connections', ownerEmail] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    },
  });

  const liveConnections: LiveConnection[] =
    props.mode === 'live' ? (connectionsQuery.data ?? []) : [];
  const controlledConnections: PendingConnection[] =
    props.mode === 'controlled' ? props.value : [];

  const usedEmails = new Set<string>(
    props.mode === 'live'
      ? [props.ownerEmail, ...liveConnections.map((c) => c.connectedEmail)]
      : controlledConnections.map((c) => c.email),
  );

  const availableMembers = members.filter((e) => !usedEmails.has(e.email));
  const availablePatrons = patrons.filter((e) => !usedEmails.has(e.email));

  const handleSelect = (entity: SearchEntity & { type: 'member' | 'patron' }) => {
    setOpen(false);
    if (props.mode === 'controlled') {
      const nextConnection: PendingConnection = {
        email: entity.email,
        type: entity.type,
        firstName: entity.firstName,
        lastName: entity.lastName,
        ...(entity.company !== undefined ? { company: entity.company } : {}),
      };
      props.onChange([...props.value, nextConnection]);
    } else {
      addConnectionMutation.mutate(entity);
    }
  };

  const isEmpty =
    props.mode === 'live'
      ? liveConnections.length === 0 && !connectionsQuery.isLoading
      : controlledConnections.length === 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Network className="w-4 h-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">Réseau</span>
      </div>

      {/* Connection badges */}
      <div className="flex flex-wrap gap-2 min-h-[1.5rem]">
        {props.mode === 'live' && connectionsQuery.isLoading && (
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        )}

        {props.mode === 'live' &&
          liveConnections.map((conn) => (
            <Badge key={conn.id} variant="secondary" className="flex items-center gap-1 pl-2 pr-1">
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full shrink-0',
                  conn.connectedType === 'member' ? 'bg-info' : 'bg-success',
                )}
              />
              <span className="text-xs">
                {conn.firstName} {conn.lastName}
              </span>
              {conn.company && (
                <span className="text-xs text-muted-foreground ml-1">· {conn.company}</span>
              )}
              <button
                type="button"
                onClick={() => removeConnectionMutation.mutate(conn.id)}
                disabled={removeConnectionMutation.isPending}
                className="ml-1 rounded hover:bg-destructive/20 p-0.5 transition-colors"
                aria-label="Supprimer"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}

        {props.mode === 'controlled' &&
          controlledConnections.map((conn) => (
            <Badge
              key={conn.email}
              variant="secondary"
              className="flex items-center gap-1 pl-2 pr-1"
            >
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full shrink-0',
                  conn.type === 'member' ? 'bg-info' : 'bg-success',
                )}
              />
              <span className="text-xs">
                {conn.firstName} {conn.lastName}
              </span>
              {conn.company && (
                <span className="text-xs text-muted-foreground ml-1">· {conn.company}</span>
              )}
              <button
                type="button"
                onClick={() => {
                  if (props.mode === 'controlled') {
                    props.onChange(props.value.filter((c) => c.email !== conn.email));
                  }
                }}
                className="ml-1 rounded hover:bg-destructive/20 p-0.5 transition-colors"
                aria-label="Supprimer"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}

        {isEmpty && (
          <span className="text-xs text-muted-foreground italic">Aucune connexion</span>
        )}
      </div>

      {/* Add combobox */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1"
            disabled={addConnectionMutation.isPending}
          >
            {addConnectionMutation.isPending ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Plus className="w-3 h-3" />
            )}
            Ajouter une connaissance
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <Command>
            <CommandInput
              placeholder="Rechercher..."
              value={searchTerm}
              onValueChange={setSearchTerm}
            />
            <CommandList className="max-h-60">
              {entitiesLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : availableMembers.length === 0 && availablePatrons.length === 0 ? (
                <CommandEmpty>Aucun résultat.</CommandEmpty>
              ) : (
                <>
                  {availableMembers.length > 0 && (
                    <CommandGroup heading="Membres">
                      {availableMembers.map((e) => (
                        <CommandItem
                          key={`m-${e.email}`}
                          value={`${e.firstName} ${e.lastName} ${e.email}`}
                          onSelect={() => handleSelect(e)}
                        >
                          <span className="w-2 h-2 rounded-full bg-info mr-2 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-sm">
                              {e.firstName} {e.lastName}
                            </div>
                            {e.company && (
                              <div className="text-xs text-muted-foreground">{e.company}</div>
                            )}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                  {availablePatrons.length > 0 && (
                    <CommandGroup heading="Mécènes">
                      {availablePatrons.map((e) => (
                        <CommandItem
                          key={`p-${e.email}`}
                          value={`${e.firstName} ${e.lastName} ${e.email}`}
                          onSelect={() => handleSelect(e)}
                        >
                          <span className="w-2 h-2 rounded-full bg-success mr-2 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-sm">
                              {e.firstName} {e.lastName}
                            </div>
                            {e.company && (
                              <div className="text-xs text-muted-foreground">{e.company}</div>
                            )}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                  {availableMembers.length === 0 && availablePatrons.length === 0 && (
                    <CommandEmpty>Aucun résultat.</CommandEmpty>
                  )}
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-info" />
          Membre
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-success" />
          Mécène
        </div>
      </div>
    </div>
  );
}
