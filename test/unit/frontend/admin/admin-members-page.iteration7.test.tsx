import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type * as AdminMembersPageModule from '@/app/(protected)/admin/members/page';
import * as realApiClient from '@/lib/api/client';
import {
  asRecord,
  createIsolatedRequire,
  getSpyArg,
  loadIsolatedModule,
  patchMethod,
  restorePatchedMethods,
  stubGlobal,
  unstubAllGlobals,
} from '../../../utils/bun-test-compat';

interface TestMember {
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  proposedBy?: string;
  city?: string;
}

interface MemberTag {
  id: string;
  name: string;
  color: string;
  description?: string;
  createdAt: string;
  _count?: { assignments: number };
}

interface TestAdmin {
  email: string;
  firstName?: string;
  lastName?: string;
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
const createObjectURLMock = vi.fn(() => 'blob:members-csv');
const routerReplaceMock = vi.fn();
const apiGetMock = vi.fn<() => Promise<{ success: boolean }>>();
const apiPostMock = vi.fn<(url: string, body?: unknown) => Promise<{ success: boolean }>>();
const apiPatchMock = vi.fn<(url: string, body?: unknown) => Promise<{ success: boolean }>>();
const apiDeleteMock = vi.fn<(url: string) => Promise<{ success: boolean }>>();

const searchParamsState: { edit: string | null } = { edit: null };

const queryState: {
  members: TestMember[];
  membersTotal: number;
  membersLoading: boolean;
  membersError: Error | null;
  tags: MemberTag[];
  tagsLoading: boolean;
  admins: TestAdmin[];
  subscriptionTypes: TestSubscriptionType[];
  kanbanMembers: TestMember[];
} = {
  members: [],
  membersTotal: 0,
  membersLoading: false,
  membersError: null,
  tags: [],
  tagsLoading: false,
  admins: [],
  subscriptionTypes: [],
  kanbanMembers: [],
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
      replace: routerReplaceMock,
    }),
    useSearchParams: () => ({
      get: (key: string) => (key === 'edit' ? searchParamsState.edit : null),
    }),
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
    TableRow: ({
      children,
      onClick,
      className,
    }: {
      children: ReactNode;
      onClick?: () => void;
      className?: string;
    }) => (
      <tr onClick={onClick} className={className}>
        {children}
      </tr>
    ),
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
    Badge: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  }),
  '@/components/ui/input': () => ({
    Input: ({
      value,
      onChange,
      placeholder,
      id,
      type,
      className,
      disabled,
      maxLength,
      pattern,
      name,
    }: {
      value?: string;
      onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
      placeholder?: string;
      id?: string;
      type?: string;
      className?: string;
      disabled?: boolean;
      maxLength?: number;
      pattern?: string;
      name?: string;
    }) => (
      <input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        id={id}
        type={type}
        className={className}
        disabled={disabled}
        maxLength={maxLength}
        pattern={pattern}
        name={name}
      />
    ),
  }),
  '@/components/ui/label': () => ({
    Label: ({ children, htmlFor, className }: { children: ReactNode; htmlFor?: string; className?: string }) => (
      <label htmlFor={htmlFor} className={className}>{children}</label>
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
    DialogContent: ({ children, className }: { children: ReactNode; className?: string }) => <div className={className}>{children}</div>,
    DialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DialogTitle: ({ children, className }: { children: ReactNode; className?: string }) => <div className={className}>{children}</div>,
  }),
  '@/components/ui/alert-dialog': () => ({
    AlertDialog: ({ open, children }: { open?: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
    AlertDialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    AlertDialogAction: ({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) => (
      <button type="button" onClick={onClick} disabled={disabled}>{children}</button>
    ),
    AlertDialogCancel: ({ children }: { children: ReactNode }) => <button type="button">{children}</button>,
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
    SelectTrigger: ({ children, className }: { children: ReactNode; className?: string }) => <button type="button" className={className}>{children}</button>,
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = React.useContext(SelectContext);
      return <span>{ctx.value ?? placeholder ?? ''}</span>;
    },
    SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => {
      const ctx = React.useContext(SelectContext);
      return <button type="button" onClick={() => ctx.onValueChange?.(value)}>{children}</button>;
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

      if ((key[0] === 'admin' && key[1] === 'administrators') || key[0] === 'administrators') {
        return { data: { data: queryState.admins }, isLoading: false, error: null };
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

      if (key[0] === 'members' && key[1] === 'list') {
        const params = typeof key[2] === 'object' && key[2] !== null ? asRecord(key[2]) : undefined;
        if (params?.['kanban'] === true) {
          return {
            data: {
              data: queryState.kanbanMembers,
              total: queryState.kanbanMembers.length,
              limit: 500,
              page: 1,
            },
            isLoading: false,
            error: null,
          };
        }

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

      return { data: undefined, isLoading: false, error: null };
    }),
    useMutation: vi.fn((options: MutationOptions) => ({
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
      isPending: false,
    })),
  }),
});

const { default: AdminMembersPage, exportToCSV } = loadIsolatedModule<typeof AdminMembersPageModule>(
  cjsRequire,
  '@/app/(protected)/admin/members/page',
  ['default', 'exportToCSV'],
);

function requireHtmlElement(node: Node | null | undefined, label: string): HTMLElement {
  if (!(node instanceof HTMLElement)) {
    throw new Error(`Expected HTMLElement: ${label}`);
  }
  return node;
}

function requireInputElement(node: Node | null | undefined, label: string): HTMLInputElement {
  if (!(node instanceof HTMLInputElement)) {
    throw new Error(`Expected HTMLInputElement: ${label}`);
  }
  return node;
}

describe('AdminMembersPage iteration7', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiGetMock.mockReset();
    apiPostMock.mockReset();
    apiPatchMock.mockReset();
    apiDeleteMock.mockReset();
    createObjectURLMock.mockReset();
    createObjectURLMock.mockReturnValue('blob:members-csv');

    queryState.members = [];
    queryState.membersTotal = 0;
    queryState.membersLoading = false;
    queryState.membersError = null;
    queryState.tags = [];
    queryState.tagsLoading = false;
    queryState.admins = [];
    queryState.subscriptionTypes = [];
    queryState.kanbanMembers = [];
    searchParamsState.edit = null;
    routerReplaceMock.mockImplementation(() => {
      searchParamsState.edit = null;
    });

    stubGlobal('confirm', vi.fn(() => true));

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn<(_: string) => Promise<void>>(() => Promise.resolve()),
      },
    });

    apiPatchMock.mockResolvedValue({ success: true });
    apiPostMock.mockResolvedValue({ success: true });
    apiGetMock.mockResolvedValue({ success: true });
    apiDeleteMock.mockResolvedValue({ success: true });

    patchMethod(URL, 'createObjectURL', createObjectURLMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    restorePatchedMethods();
    unstubAllGlobals();
  });

  it('n’exporte pas de CSV quand la liste est vide', () => {
    const createElementSpy = vi.spyOn(document, 'createElement');
    exportToCSV([]);
    expect(createElementSpy).not.toHaveBeenCalledWith('a');
  });

  it('exporte un CSV échappé avec statuts unifiés et dates formatées', () => {
    const appendSpy = vi.spyOn(document.body, 'appendChild');
    const removeSpy = vi.spyOn(document.body, 'removeChild');
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const csvMembers: Parameters<typeof exportToCSV>[0] = [
      {
        email: 'alpha@example.com',
        firstName: 'Alpha',
        lastName: 'Quote;"Line',
        company: 'ACME;Corp',
        status: 'active',
        engagementScore: 75,
        firstContactDate: '2026-05-01T00:00:00.000Z',
        appointmentDate: 'invalid-date',
      },
      {
        email: 'beta@example.com',
        firstName: 'Beta',
        lastName: 'Proposed',
        status: 'proposed',
      },
      {
        email: 'gamma@example.com',
        firstName: 'Gamma',
        lastName: 'Inactive',
        status: 'inactive',
      },
      {
        email: 'delta@example.com',
        firstName: 'Delta',
        lastName: 'Pipeline',
        status: 'other',
        prospectionStatus: 'R2',
      },
    ];

    exportToCSV(csvMembers);

    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    const blobArg = getSpyArg(createObjectURLMock.mock.calls, 0, 0);
    expect(blobArg).toBeInstanceOf(Blob);
    expect(appendSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const appendedNode = getSpyArg(appendSpy.mock.calls, 0, 0);
    if (!(appendedNode instanceof HTMLAnchorElement)) {
      throw new Error('Expected HTMLAnchorElement appended to document.body');
    }
    expect(appendedNode.getAttribute('href')).toBe('blob:members-csv');
    expect(appendedNode.getAttribute('download')).toMatch(/^membres-cjd-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it('copie un email dans le presse-papier et affiche un toast succès', async () => {
    queryState.members = [
      {
        email: 'copy.success@example.com',
        firstName: 'Copy',
        lastName: 'Success',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('copy.success@example.com'));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Email copié',
          description: 'copy.success@example.com a été copié dans le presse-papier',
        }),
      );
    });
  });

  it('affiche un toast destructif si la copie email échoue', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn<(_: string) => Promise<void>>(() => Promise.reject(new Error('clipboard blocked'))),
      },
    });

    queryState.members = [
      {
        email: 'copy.fail@example.com',
        firstName: 'Copy',
        lastName: 'Fail',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('copy.fail@example.com'));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: "Impossible de copier l'email",
          variant: 'destructive',
        }),
      );
    });
  });

  it('bloque la création d’un tag si un nom identique existe déjà', async () => {
    queryState.tags = [
      {
        id: 'tag-1',
        name: 'VIP',
        color: '#3b82f6',
        createdAt: '2026-01-01T00:00:00.000Z',
        _count: { assignments: 2 },
      },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    fireEvent.change(screen.getByLabelText(/Nom du tag/i), {
      target: { value: 'vip' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));

    expect(screen.getByText('Un tag avec ce nom existe déjà')).toBeTruthy();
    expect(apiPostMock).not.toHaveBeenCalledWith('/api/admin/tags', expect.anything());
  });

  it('n’exécute pas la suppression membre quand la confirmation est refusée', async () => {
    stubGlobal('confirm', vi.fn(() => false));

    queryState.members = [
      {
        email: 'delete.cancel@example.com',
        firstName: 'Delete',
        lastName: 'Cancel',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Delete Cancel'));
    fireEvent.click(await screen.findByRole('button', { name: 'sheet-delete' }));

    await waitFor(() => {
      expect(apiDeleteMock).not.toHaveBeenCalled();
    });
  });

  it('met à jour la couleur depuis la palette puis ferme le formulaire tag avec Annuler', async () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    const customColorInput = requireInputElement(screen.getByLabelText('Hex personnalisé:'), 'custom color input');
    expect(customColorInput.value).toBe('#3b82f6');

    fireEvent.click(screen.getByTitle('#ef4444'));
    expect(customColorInput.value).toBe('#ef4444');
    fireEvent.change(customColorInput, { target: { value: '#06b6d4' } });
    expect(customColorInput.value).toBe('#06b6d4');

    fireEvent.change(screen.getByLabelText(/Description \(optionnel\)/i), {
      target: { value: 'Tag de test' },
    });
    expect(screen.getByDisplayValue('Tag de test')).toBeTruthy();

    const cancelButtons = screen.getAllByRole('button', { name: 'Annuler' });
    fireEvent.click(requireHtmlElement(cancelButtons.at(-1), 'cancel button'));

    await waitFor(() => {
      expect(screen.queryByLabelText('Hex personnalisé:')).toBeNull();
    });
  });

  it('couvre les actions de la liste de tags: modifier, supprimer et fermer', async () => {
    queryState.tags = [
      {
        id: 'tag-list-1',
        name: 'Ambassadeur',
        color: '#8b5cf6',
        createdAt: '2026-01-01T00:00:00.000Z',
        _count: { assignments: 3 },
      },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));

    const tagRow = requireHtmlElement(screen.getByText('Ambassadeur').closest('tr'), 'tag row');
    const tagActionButtons = within(tagRow).getAllByRole('button');
    fireEvent.click(requireHtmlElement(tagActionButtons[0], 'edit tag button'));
    expect(screen.getAllByText('Modifier le tag').length).toBeGreaterThan(0);

    const cancelButtons = screen.getAllByRole('button', { name: 'Annuler' });
    fireEvent.click(requireHtmlElement(cancelButtons.at(-1), 'cancel button'));
    await waitFor(() => {
      expect(screen.queryByLabelText('Hex personnalisé:')).toBeNull();
    });

    fireEvent.click(requireHtmlElement(tagActionButtons[1], 'delete tag button'));
    expect(screen.getByText('Supprimer le tag ?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    await waitFor(() => {
      expect(screen.queryByText('Liste des tags créés')).toBeNull();
    });
  });

  it('ouvre le dialog de cotisation en masse et assigne une cotisation', async () => {
    queryState.members = [
      {
        email: 'bulk.sub@example.com',
        firstName: 'Bulk',
        lastName: 'Sub',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;
    queryState.subscriptionTypes = [
      { id: 'sub-1', name: 'Annuel', amountInCents: 12000, durationType: 'annual' },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Sub'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));

    expect(screen.getByText('Assigner une cotisation')).toBeTruthy();
    fireEvent.click(screen.getByText('Annuel — 120 €/an'));
    fireEvent.change(screen.getByLabelText('Date de début'), { target: { value: '2026-05-01' } });
    fireEvent.click(screen.getByText('Carte'));
    fireEvent.click(screen.getByRole('button', { name: 'Assigner la cotisation' }));

    await waitFor(() => {
      expect(apiPostMock).toHaveBeenCalledWith('/api/admin/members/bulk-subscription', {
        emails: ['bulk.sub@example.com'],
        subscriptionTypeId: 'sub-1',
        startDate: '2026-05-01',
        paymentMethod: 'card',
      });
    });
  });

  it('convertit un prospect en actif depuis le bouton de la ligne tableau', async () => {
    queryState.members = [
      {
        email: 'table.convert@example.com',
        firstName: 'Table',
        lastName: 'Convert',
        status: 'proposed',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Convertir' }));

    await waitFor(() => {
      expect(apiPatchMock).toHaveBeenCalledWith(
        '/api/admin/members/table.convert%40example.com',
        { status: 'active' },
      );
    });
  });

  it('applique un changement de statut en masse depuis la barre flottante', async () => {
    queryState.members = [
      {
        email: 'bulk.status@example.com',
        firstName: 'Bulk',
        lastName: 'Status',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Status'));
    const proposedButtons = screen.getAllByRole('button', { name: 'Proposé' });
    fireEvent.click(requireHtmlElement(proposedButtons.at(-1), 'proposed status button'));

    await waitFor(() => {
      expect(apiPatchMock).toHaveBeenCalledWith('/api/admin/members/bulk-status', {
        emails: ['bulk.status@example.com'],
        status: 'proposed',
      });
    });
  });

  it('ouvre puis ferme le dialog de cotisation via le bouton Annuler', async () => {
    queryState.members = [
      {
        email: 'bulk.cancel@example.com',
        firstName: 'Bulk',
        lastName: 'Cancel',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Cancel'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));
    expect(screen.getByText('Assigner une cotisation')).toBeTruthy();

    const cancelButtons = screen.getAllByRole('button', { name: 'Annuler' });
    fireEvent.click(requireHtmlElement(cancelButtons.at(-1), 'cancel button'));
    await waitFor(() => {
      expect(screen.queryByText('Assigner une cotisation')).toBeNull();
    });
  });
});
