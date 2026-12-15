import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type AdminMembersPageType from '@/app/(protected)/admin/members/page';
import * as realApiClient from '@/lib/api/client';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  stubGlobal,
  unstubAllGlobals,
} from '../../../utils/bun-test-compat';

interface TestMember {
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  prospectionStatus?: string | null;
}

interface MemberTag {
  id: string;
  name: string;
  color: string;
  description?: string;
  createdAt: string;
  _count?: { assignments: number };
}

interface TestSubscriptionType {
  id: string;
  name: string;
  amountInCents: number;
  durationType: string;
}

interface MutationOptions {
  mutationFn: (variables: unknown) => Promise<unknown>;
  onSuccess?: (data: unknown, variables: unknown) => void | Promise<void>;
  onError?: (error: Error) => void;
}

interface QueryOptionsLike {
  queryKey: readonly unknown[];
  enabled?: boolean;
}

const toastMock = vi.fn();
const invalidateQueriesMock = vi.fn();
const refetchQueriesMock = vi.fn();
const apiGetMock = vi.fn<() => Promise<{ success: boolean }>>();
const apiPostMock = vi.fn<(url: string, body?: unknown) => Promise<{ success: boolean }>>();
const apiPatchMock = vi.fn<(url: string, body?: unknown) => Promise<{ success: boolean }>>();
const apiDeleteMock = vi.fn<(url: string) => Promise<{ success: boolean }>>();

const queryState: {
  members: TestMember[];
  membersTotal: number;
  membersLoading: boolean;
  membersError: Error | null;
  tags: MemberTag[];
  tagsLoading: boolean;
  subscriptionTypes: TestSubscriptionType[];
} = {
  members: [],
  membersTotal: 0,
  membersLoading: false,
  membersError: null,
  tags: [],
  tagsLoading: false,
  subscriptionTypes: [],
};

const mutationState = {
  updatePending: false,
  deletePending: false,
  convertPending: false,
  createTagPending: false,
  updateTagPending: false,
  deleteTagPending: false,
  index: 0,
};

const navigationState: {
  editEmail: string | null;
  replace: ReturnType<typeof vi.fn>;
} = {
  editEmail: null,
  replace: vi.fn(),
};

const SelectContext = React.createContext<{
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}>({});

const IconMock = ({ className }: { className?: string }): ReactNode => (
  <svg data-testid="icon" className={className} />
);

const cjsRequire = createIsolatedRequire(import.meta.url, {
  'next/link': () => ({
    default: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
  }),
  'next/navigation': () => ({
    useRouter: () => ({
      replace: (url: string) => {
        navigationState.replace(url);
        navigationState.editEmail = null;
      },
    }),
    useSearchParams: () => ({ get: () => navigationState.editEmail }),
  }),
  '@/hooks/use-toast': () => ({
    useToast: () => ({ toast: toastMock }),
  }),
  '@/components/ui/card': () => ({
    Card: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    CardHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    CardTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
    CardDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
    CardContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  }),
  '@/components/ui/button': () => ({
    Button: ({
      children,
      onClick,
      disabled,
      type,
      className,
    }: {
      children: ReactNode;
      onClick?: () => void;
      disabled?: boolean;
      type?: 'button' | 'submit' | 'reset';
      className?: string;
    }) => (
      <button type={type ?? 'button'} onClick={onClick} disabled={disabled} className={className}>
        {children}
      </button>
    ),
  }),
  '@/components/ui/table': () => ({
    Table: ({ children }: { children: ReactNode }) => <table>{children}</table>,
    TableHeader: ({ children }: { children: ReactNode }) => <thead>{children}</thead>,
    TableBody: ({ children }: { children: ReactNode }) => <tbody>{children}</tbody>,
    TableRow: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => <tr onClick={onClick}>{children}</tr>,
    TableHead: ({ children }: { children: ReactNode }) => <th>{children}</th>,
    TableCell: ({
      children,
      onClick,
      colSpan,
      className,
      title,
    }: {
      children: ReactNode;
      onClick?: (event: React.MouseEvent<HTMLTableCellElement>) => void;
      colSpan?: number;
      className?: string;
      title?: string;
    }) => (
      <td onClick={onClick} colSpan={colSpan} className={className} title={title}>
        {children}
      </td>
    ),
  }),
  '@/components/ui/badge': () => ({
    Badge: ({ children }: { children: ReactNode }) => <span data-testid="member-status-badge">{children}</span>,
  }),
  '@/components/ui/input': () => ({
    Input: ({
      value,
      onChange,
      placeholder,
      id,
      type,
      disabled,
      maxLength,
      pattern,
      name,
      className,
    }: {
      value?: string;
      onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
      placeholder?: string;
      id?: string;
      type?: string;
      disabled?: boolean;
      maxLength?: number;
      pattern?: string;
      name?: string;
      className?: string;
    }) => (
      <input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        id={id}
        type={type}
        disabled={disabled}
        maxLength={maxLength}
        pattern={pattern}
        name={name}
        className={className}
      />
    ),
  }),
  '@/components/ui/label': () => ({
    Label: ({ children, htmlFor, className }: { children: ReactNode; htmlFor?: string; className?: string }) => (
      <label htmlFor={htmlFor} className={className}>
        {children}
      </label>
    ),
  }),
  '@/components/ui/checkbox': () => ({
    Checkbox: ({
      checked,
      onCheckedChange,
      'aria-label': ariaLabel,
    }: {
      checked?: boolean | 'indeterminate';
      onCheckedChange?: (value: boolean | 'indeterminate') => void;
      'aria-label'?: string;
    }) => (
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked === true}
        onChange={(event) => onCheckedChange?.(event.target.checked)}
      />
    ),
  }),
  '@/components/ui/dialog': () => ({
    Dialog: ({ open, children }: { open?: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
    DialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  }),
  '@/components/ui/alert-dialog': () => ({
    AlertDialog: ({ open, children }: { open?: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
    AlertDialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogAction: ({
      children,
      onClick,
      disabled,
    }: {
      children: ReactNode;
      onClick?: () => void;
      disabled?: boolean;
    }) => (
      <button type="button" onClick={onClick} disabled={disabled}>
        {children}
      </button>
    ),
    AlertDialogCancel: ({ children, disabled }: { children: ReactNode; disabled?: boolean }) => (
      <button type="button" disabled={disabled}>
        {children}
      </button>
    ),
  }),
  '@/components/ui/select': () => ({
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value?: string;
      onValueChange?: (value: string) => void;
      children: ReactNode;
    }) => <SelectContext.Provider value={{ value, onValueChange }}>{children}</SelectContext.Provider>,
    SelectTrigger: ({ children }: { children: ReactNode }) => <button type="button">{children}</button>,
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = React.useContext(SelectContext);
      return <span>{ctx.value ?? placeholder ?? ''}</span>;
    },
    SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => {
      const ctx = React.useContext(SelectContext);
      return (
        <button type="button" onClick={() => ctx.onValueChange?.(value)}>
          {children}
        </button>
      );
    },
  }),
  '@/app/(protected)/admin/members/add-member-dialog': () => ({
    AddMemberDialog: ({ open }: { open: boolean }): ReactNode => (open ? <div>add-member-dialog-open</div> : null),
  }),
  '@/app/(protected)/admin/members/member-details-sheet': () => ({
    MemberDetailsSheet: ({
      open,
      email,
      onClose,
      onEdit,
      onDelete,
      onConvertToActive,
    }: {
      open: boolean;
      email: string | null;
      onDelete: (value: string) => void;
      onEdit: (member: unknown) => void;
      onClose: () => void;
      onConvertToActive: (value: string) => void;
      isConvertingToActive: boolean;
      isDeletingMember: boolean;
    }) => {
      if (!open || !email) return null;
      return (
        <div>
          <button type="button" onClick={onClose}>
            sheet-close
          </button>
          <button
            type="button"
            onClick={() => onEdit({ email, firstName: 'Sheet', lastName: 'Member', status: 'active' })}
          >
            sheet-edit
          </button>
          <button type="button" onClick={() => onConvertToActive(email)}>sheet-convert</button>
          <button type="button" onClick={() => onDelete(email)}>sheet-delete</button>
        </div>
      );
    },
  }),
  'lucide-react': () => ({
    Loader2: IconMock,
    Plus: IconMock,
    Pencil: IconMock,
    Trash2: IconMock,
    Search: IconMock,
    UserCheck: IconMock,
    UserPlus: IconMock,
    Eye: IconMock,
    Download: IconMock,
    BarChart3: IconMock,
    Tag: IconMock,
    List: IconMock,
    LayoutGrid: IconMock,
    UserSearch: IconMock,
  }),
  '@/lib/api/client': () => ({
    ...realApiClient,
    api: {
      ...realApiClient.api,
      get: apiGetMock,
      post: apiPostMock,
      patch: apiPatchMock,
      delete: apiDeleteMock,
    },
  }),
  '@tanstack/react-query': () => ({
    ...realReactQuery,
    useQueryClient: () => ({
      invalidateQueries: invalidateQueriesMock,
      refetchQueries: refetchQueriesMock,
    }),
    useQuery: vi.fn((options: QueryOptionsLike) => {
      const key = options.queryKey;

      if (key[0] === 'members' && key[1] === 'list') {
        return {
          data: {
            data: queryState.members,
            total: queryState.membersTotal,
            limit: 20,
            page: 1,
          },
          isLoading: queryState.membersLoading,
          error: queryState.membersError,
        };
      }

      if (key[0] === 'administrators') {
        return { data: { data: [] }, isLoading: false, error: null };
      }

      if (key[0] === 'subscription-types') {
        return { data: { data: queryState.subscriptionTypes }, isLoading: false, error: null };
      }

      if (key[0] === 'members' && key[1] === 'tags') {
        if (options.enabled === false) {
          return { data: [], isLoading: false, error: null };
        }
        return { data: queryState.tags, isLoading: queryState.tagsLoading, error: null };
      }

      return { data: undefined, isLoading: false, error: null };
    }),
    useMutation: vi.fn((options: MutationOptions) => {
      const idx = mutationState.index % 6;
      mutationState.index += 1;

      const pendingByIndex = [
        mutationState.createTagPending,
        mutationState.updateTagPending,
        mutationState.deleteTagPending,
        mutationState.updatePending,
        mutationState.deletePending,
        mutationState.convertPending,
      ];

      return {
        mutate: (variables: unknown) => {
          void options
            .mutationFn(variables)
            .then((data) => {
              return options.onSuccess?.(data, variables);
            })
            .catch((error: unknown) => {
              const normalized = error instanceof Error ? error : new Error('mutation failed');
              options.onError?.(normalized);
            });
        },
        isPending: pendingByIndex[idx] ?? false,
      };
    }),
  }),
});

const { default: AdminMembersPage } = loadIsolatedModule<{ default: typeof AdminMembersPageType }>(
  cjsRequire,
  '@/app/(protected)/admin/members/page',
  ['default'],
);

function requireHtmlElement(node: Node | null | undefined, label: string): HTMLElement {
  if (!(node instanceof HTMLElement)) {
    throw new Error(`Expected HTMLElement: ${label}`);
  }
  return node;
}

function requireButtonElement(node: Node | null | undefined, label: string): HTMLButtonElement {
  if (!(node instanceof HTMLButtonElement)) {
    throw new Error(`Expected HTMLButtonElement: ${label}`);
  }
  return node;
}

describe('AdminMembersPage iteration13 coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiGetMock.mockReset();
    apiPostMock.mockReset();
    apiPatchMock.mockReset();
    apiDeleteMock.mockReset();

    queryState.members = [];
    queryState.membersTotal = 0;
    queryState.membersLoading = false;
    queryState.membersError = null;
    queryState.tags = [];
    queryState.tagsLoading = false;
    queryState.subscriptionTypes = [];

    mutationState.updatePending = false;
    mutationState.deletePending = false;
    mutationState.convertPending = false;
    mutationState.createTagPending = false;
    mutationState.updateTagPending = false;
    mutationState.deleteTagPending = false;
    mutationState.index = 0;

    navigationState.editEmail = null;
    navigationState.replace.mockReset();

    apiPatchMock.mockResolvedValue({ success: true });
    apiPostMock.mockResolvedValue({ success: true });
    apiGetMock.mockResolvedValue({ success: true });
    apiDeleteMock.mockResolvedValue({ success: true });
  });

  afterEach(() => {
    unstubAllGlobals();
  });

  it('affiche le loader des tags quand le chargement est actif', () => {
    queryState.tagsLoading = true;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));

    expect(screen.queryByText('Aucun tag créé pour le moment')).toBeNull();
    expect(screen.getByText('0 tags disponibles')).toBeTruthy();
  });

  it('bloque la soumission quand le nom du tag est vide (branche requise non atteignable via UI)', () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: '   ' },
    });
    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '#3b82f6' },
    });

    const submitButton = requireButtonElement(
      screen.getByRole('button', { name: 'Créer le tag' }),
      'create tag button',
    );
    expect(submitButton.disabled).toBe(true);
  });

  it('valide la longueur minimale du nom de tag', () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: 'A' },
    });
    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '#3b82f6' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));

    expect(screen.getByText('Le nom doit contenir au moins 2 caractères')).toBeTruthy();
  });

  it('valide la longueur maximale du nom de tag', () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: 'A'.repeat(51) },
    });
    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '#3b82f6' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));

    expect(screen.getByText('Le nom ne peut pas dépasser 50 caractères')).toBeTruthy();
  });

  it('couvre le fallback de suppression de tag en erreur', async () => {
    queryState.tags = [
      {
        id: 'tag-delete-error-13',
        name: 'A traiter',
        color: '#0ea5e9',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    apiDeleteMock.mockRejectedValueOnce(new Error(''));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));

    const tagRow = requireHtmlElement(screen.getByText('A traiter').closest('tr'), 'tag row');
    const rowButtons = within(tagRow).getAllByRole('button');
    fireEvent.click(requireHtmlElement(rowButtons[1], 'delete tag button'));

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'Erreur lors de la suppression du tag',
          variant: 'destructive',
        }),
      );
    });
  });

  it('couvre la suppression membre confirmée (deleteMutation)', async () => {
    stubGlobal('confirm', vi.fn(() => true));

    queryState.members = [
      {
        email: 'delete.ok@example.com',
        firstName: 'Delete',
        lastName: 'Ok',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Delete Ok'));
    fireEvent.click(await screen.findByRole('button', { name: 'sheet-delete' }));

    await waitFor(() => {
      expect(apiDeleteMock).toHaveBeenCalledWith('/api/admin/members/delete.ok%40example.com');
    });
  });

  it('couvre la fermeture du dialog d’édition membre (reset selectedMember)', async () => {
    queryState.members = [
      {
        email: 'edit.close@example.com',
        firstName: 'Edit',
        lastName: 'Close',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Edit Close'));
    fireEvent.click(await screen.findByRole('button', { name: 'sheet-edit' }));

    expect(screen.getByText('Modifier le membre')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    await waitFor(() => {
      expect(screen.queryByText('Modifier le membre')).toBeNull();
    });
  });

  it('couvre l’erreur de suppression membre confirmée (deleteMutation.onError)', async () => {
    stubGlobal('confirm', vi.fn(() => true));
    apiDeleteMock.mockRejectedValueOnce(new Error('suppression membre impossible'));

    queryState.members = [
      {
        email: 'delete.error@example.com',
        firstName: 'Delete',
        lastName: 'Error',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Delete Error'));
    fireEvent.click(await screen.findByRole('button', { name: 'sheet-delete' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'suppression membre impossible',
          variant: 'destructive',
        }),
      );
    });
  });

  it('couvre l’erreur de modification membre (updateMutation.onError)', async () => {
    apiPatchMock.mockRejectedValueOnce(new Error('mise à jour membre impossible'));

    queryState.members = [
      {
        email: 'update.error@example.com',
        firstName: 'Update',
        lastName: 'Error',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Update Error'));
    fireEvent.click(await screen.findByRole('button', { name: 'sheet-edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'mise à jour membre impossible',
          variant: 'destructive',
        }),
      );
    });
  });

  it('valide couleur requise puis efface l\'erreur au changement de champ', async () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: 'Tag QA' },
    });
    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));

    expect(screen.getByText('La couleur est requise')).toBeTruthy();
    expect(apiPostMock).not.toHaveBeenCalledWith('/api/admin/tags', expect.anything());

    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '#22c55e' },
    });

    await waitFor(() => {
      expect(screen.queryByText('La couleur est requise')).toBeNull();
    });
  });

  it('couvre la soumission création tag (branche createTagMutation)', async () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: '  Nouveau Tag  ' },
    });
    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '#1d4ed8' },
    });
    fireEvent.change(screen.getByLabelText('Description (optionnel)'), {
      target: { value: '   ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));

    await waitFor(() => {
      expect(apiPostMock).toHaveBeenCalledWith('/api/admin/tags', {
        name: 'Nouveau Tag',
        color: '#1d4ed8',
        description: undefined,
      });
    });
  });

  it('couvre le fallback d’erreur de création de tag', async () => {
    apiPostMock.mockRejectedValueOnce(new Error(''));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: 'Tag erreur create' },
    });
    fireEvent.change(screen.getByLabelText('Hex personnalisé:'), {
      target: { value: '#1d4ed8' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'Erreur lors de la création du tag',
          variant: 'destructive',
        }),
      );
    });
  });

  it('couvre la soumission édition tag + fallback usages à 0', async () => {
    queryState.tags = [
      {
        id: 'tag-edit-12',
        name: 'Historique',
        color: '#334155',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));

    const row = requireHtmlElement(screen.getByText('Historique').closest('tr'), 'tag row');

    const cells = within(row).getAllByRole('cell');
    const thirdCell = requireHtmlElement(cells[2], 'usage count cell');
    expect(thirdCell.textContent?.trim()).toBe('0');

    const rowButtons = within(row).getAllByRole('button');
    fireEvent.click(requireHtmlElement(rowButtons[0], 'edit tag button'));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: '  Historique Plus  ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Modifier le tag' }));

    await waitFor(() => {
      expect(apiPatchMock).toHaveBeenCalledWith('/api/admin/tags/tag-edit-12', {
        name: 'Historique Plus',
        color: '#334155',
        description: undefined,
      });
    });
  });

  it('couvre le fallback d’erreur de modification de tag', async () => {
    queryState.tags = [
      {
        id: 'tag-edit-error-13',
        name: 'Tag edit',
        color: '#334155',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    apiPatchMock.mockRejectedValueOnce(new Error(''));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));

    const row = requireHtmlElement(screen.getByText('Tag edit').closest('tr'), 'tag row');
    const rowButtons = within(row).getAllByRole('button');
    fireEvent.click(requireHtmlElement(rowButtons[0], 'edit tag button'));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: 'Tag edit updated' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Modifier le tag' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'Erreur lors de la modification du tag',
          variant: 'destructive',
        }),
      );
    });
  });

  it('affiche "Enregistrement..." quand la mutation update membre est pending', () => {
    mutationState.updatePending = true;
    navigationState.editEmail = 'pending.edit@example.com';
    queryState.members = [
      {
        email: 'pending.edit@example.com',
        firstName: 'Pending',
        lastName: 'Edit',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    expect(screen.getByText('Enregistrement...')).toBeTruthy();
    expect(navigationState.replace).toHaveBeenCalledWith('/admin/members');
  });

  it('couvre fallback du message d\'erreur bulk delete', async () => {
    queryState.members = [
      { email: 'bulk.delete.err@example.com', firstName: 'Bulk', lastName: 'Delete', status: 'active' },
    ];
    queryState.membersTotal = 1;

    apiPostMock.mockImplementationOnce(() => Promise.reject('bulk delete failed'));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Delete'));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer 1 membre(s)' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'Erreur lors de la suppression',
          variant: 'destructive',
        }),
      );
    });
  });

  it('couvre fallback du message d\'erreur bulk subscription', async () => {
    queryState.members = [
      { email: 'bulk.sub.err@example.com', firstName: 'Bulk', lastName: 'Sub', status: 'active' },
    ];
    queryState.membersTotal = 1;
    queryState.subscriptionTypes = [
      { id: 'sub-annual-12', name: 'Annuel', amountInCents: 12000, durationType: 'yearly' },
    ];

    apiPostMock.mockImplementationOnce(() => Promise.reject('bulk assign failed'));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Sub'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));
    fireEvent.click(screen.getByText('Annuel — 120 €/an'));
    fireEvent.click(screen.getByRole('button', { name: 'Assigner la cotisation' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: "Erreur lors de l'assignation",
          variant: 'destructive',
        }),
      );
    });
  });
});
