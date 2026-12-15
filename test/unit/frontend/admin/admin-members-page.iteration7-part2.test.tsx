import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import type AdminMembersPageType from '@/app/(protected)/admin/members/page';
import * as realApiClient from '@/lib/api/client';
import {
  asRecord,
  createIsolatedRequire,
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

describe('AdminMembersPage iteration7 (part 2)', () => {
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

    apiPatchMock.mockResolvedValue({ success: true });
    apiPostMock.mockResolvedValue({ success: true });
    apiGetMock.mockResolvedValue({ success: true });
    apiDeleteMock.mockResolvedValue({ success: true });

    patchMethod(URL, 'createObjectURL', createObjectURLMock);
  });

  afterEach(() => {
    restorePatchedMethods();
    unstubAllGlobals();
  });

  it('désélectionne toute la sélection via le bouton Annuler de la barre flottante', async () => {
    queryState.members = [
      {
        email: 'bulk.unselect@example.com',
        firstName: 'Bulk',
        lastName: 'Unselect',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Unselect'));
    expect(screen.getByText('1 sélectionné(s)')).toBeTruthy();

    const cancelButtons = screen.getAllByRole('button', { name: 'Annuler' });
    fireEvent.click(requireHtmlElement(cancelButtons[0], 'cancel selection button'));

    await waitFor(() => {
      expect(screen.queryByText('1 sélectionné(s)')).toBeNull();
    });
  });

  it('couvre les branches des filtres de statut et les changements de filtres annexes', async () => {
    queryState.members = [
      {
        email: 'filters.coverage@example.com',
        firstName: 'Filters',
        lastName: 'Coverage',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;
    queryState.admins = [
      { email: 'admin.named@example.com', firstName: 'Ada', lastName: 'Lovelace' },
      { email: 'admin.raw@example.com' },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Proposé' }));
    fireEvent.click(screen.getByRole('button', { name: 'Proposé' }));

    fireEvent.click(screen.getByRole('button', { name: 'Inactif' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inactif' }));

    fireEvent.change(screen.getByPlaceholderText('Rechercher par nom, email...'), {
      target: { value: 'fil' },
    });
    expect(screen.getByDisplayValue('fil')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Somme (80)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tous les responsables' }));
  });

  it('couvre le toggle du filtre actif et le reset vers Tous', () => {
    queryState.members = [
      {
        email: 'active.toggle@example.com',
        firstName: 'Active',
        lastName: 'Toggle',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Actif' }));
    fireEvent.click(screen.getByRole('button', { name: 'Actif' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tous' }));

    expect(screen.getByRole('button', { name: 'Tous' })).toBeTruthy();
  });

  it('sélectionne des responsables (nom complet et email brut)', async () => {
    queryState.members = [
      {
        email: 'admin.filter@example.com',
        firstName: 'Admin',
        lastName: 'Filter',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;
    queryState.admins = [
      { email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
      { email: 'raw-admin@example.com' },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Ada Lovelace' }));
    const rawAdminButtons = screen.getAllByRole('button', { name: 'raw-admin@example.com' });
    fireEvent.click(requireHtmlElement(rawAdminButtons.at(-1), 'raw admin button'));

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'raw-admin@example.com' }).length).toBeGreaterThan(0);
    });
  });

  it('ouvre la confirmation de suppression en masse puis supprime', async () => {
    queryState.members = [
      {
        email: 'bulk.delete@example.com',
        firstName: 'Bulk',
        lastName: 'Delete',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Delete'));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(screen.getByText('Supprimer 1 membre(s) ?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer 1 membre(s)' }));

    await waitFor(() => {
      expect(apiPostMock).toHaveBeenCalledWith('/api/admin/members/bulk-delete', {
        emails: ['bulk.delete@example.com'],
      });
    });
  });

  it('affiche les libellés de durée mensuelle et trimestrielle dans la sélection de cotisation', () => {
    queryState.members = [
      {
        email: 'sub.labels@example.com',
        firstName: 'Sub',
        lastName: 'Labels',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;
    queryState.subscriptionTypes = [
      { id: 'sub-month', name: 'Mensuel', amountInCents: 1000, durationType: 'monthly' },
      { id: 'sub-quarter', name: 'Trimestriel', amountInCents: 3000, durationType: 'quarterly' },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Sub Labels'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));

    expect(screen.getByText('Mensuel — 10 €/mois')).toBeTruthy();
    expect(screen.getByText('Trimestriel — 30 €/trim.')).toBeTruthy();
  });

  it('couvre les callbacks du sheet: édition et conversion prospect actif', async () => {
    queryState.members = [
      {
        email: 'sheet.member@example.com',
        firstName: 'Sheet',
        lastName: 'Member',
        status: 'proposed',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Sheet Member'));
    fireEvent.click(screen.getByRole('button', { name: 'sheet-edit' }));
    expect(screen.getByText('Modifier le membre')).toBeTruthy();

    fireEvent.click(screen.getByText('Sheet Member'));
    fireEvent.click(screen.getByRole('button', { name: 'sheet-convert' }));

    await waitFor(() => {
      expect(apiPatchMock).toHaveBeenCalledWith(
        '/api/admin/members/sheet.member%40example.com',
        { status: 'active' },
      );
    });
  });

  it('couvre la validation et la sauvegarde du dialog d’édition membre', async () => {
    queryState.members = [
      {
        email: 'edit.member@example.com',
        firstName: 'Edit',
        lastName: 'Member',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Edit Member'));
    fireEvent.click(screen.getByRole('button', { name: 'sheet-edit' }));

    const firstNameInput = screen.getByLabelText('Prénom *');
    const lastNameInput = screen.getByLabelText('Nom *');
    fireEvent.change(firstNameInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'Le prénom et le nom sont obligatoires',
          variant: 'destructive',
        }),
      );
    });

    fireEvent.change(firstNameInput, { target: { value: 'Edited' } });
    fireEvent.change(lastNameInput, { target: { value: 'MemberUpdated' } });
    fireEvent.change(screen.getByLabelText('Entreprise'), { target: { value: 'Acme' } });
    fireEvent.change(screen.getByLabelText('Téléphone'), { target: { value: '0102030405' } });
    fireEvent.change(screen.getByLabelText('Poste'), { target: { value: 'CEO' } });
    fireEvent.change(screen.getByLabelText('Rôle CJD'), { target: { value: 'Président' } });
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Notes test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => {
      expect(apiPatchMock).toHaveBeenCalledWith(
        '/api/admin/members/edit.member%40example.com',
        expect.objectContaining({
          firstName: 'Edited',
          lastName: 'MemberUpdated',
          company: 'Acme',
          phone: '0102030405',
          role: 'CEO',
          cjdRole: 'Président',
          notes: 'Notes test',
        }),
      );
    });
  });

  it('couvre la fermeture du sheet membre via onClose', async () => {
    queryState.members = [
      {
        email: 'sheet.close@example.com',
        firstName: 'Sheet',
        lastName: 'Close',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByText('Sheet Close'));
    expect(screen.getByRole('button', { name: 'sheet-close' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'sheet-close' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'sheet-close' })).toBeNull();
    });
  });

  it('affiche un loader pendant le chargement', () => {
    queryState.membersLoading = true;

    render(<AdminMembersPage />);

    expect(screen.getAllByTestId('icon').length).toBeGreaterThan(0);
  });

  it('affiche l’état d’erreur quand la requête membres échoue', () => {
    queryState.membersError = new Error('network down');

    render(<AdminMembersPage />);

    expect(screen.getByText('Impossible de charger les membres')).toBeTruthy();
    expect(screen.getByText('network down')).toBeTruthy();
  });

  it('ouvre le dialog d’ajout membre depuis le bouton principal', () => {
    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un membre' }));

    expect(screen.getByText('add-member-dialog-open')).toBeTruthy();
  });

  it('ouvre automatiquement le dialog édition depuis le paramètre ?edit puis nettoie l’URL', async () => {
    searchParamsState.edit = 'search.param@example.com';
    queryState.members = [
      {
        email: 'search.param@example.com',
        firstName: 'Search',
        lastName: 'Param',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    await waitFor(() => {
      expect(screen.getByText('Modifier le membre')).toBeTruthy();
      expect(routerReplaceMock).toHaveBeenCalledWith('/admin/members');
    });
  });

  it('affiche un toast destructif quand export CSV est déclenché sans membre filtré', async () => {
    queryState.members = [];
    queryState.membersTotal = 0;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Exporter CSV' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Aucun membre à exporter',
          variant: 'destructive',
        }),
      );
    });
  });

  it('exporte les membres filtrés depuis le bouton Exporter CSV et affiche un toast succès', async () => {
    queryState.members = [
      {
        email: 'export.button@example.com',
        firstName: 'Export',
        lastName: 'Button',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Exporter CSV' }));

    await waitFor(() => {
      expect(createObjectURLMock).toHaveBeenCalled();
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Export CSV réussi',
          description: '1 membre(s) exporté(s)',
        }),
      );
    });
  });

  it('affiche un toast d’erreur quand le changement de statut en masse échoue', async () => {
    queryState.members = [
      {
        email: 'bulk.error@example.com',
        firstName: 'Bulk',
        lastName: 'Error',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;
    apiPatchMock.mockRejectedValueOnce(new Error('bulk status failed'));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Error'));
    const inactiveButtons = screen.getAllByRole('button', { name: 'Inactif' });
    fireEvent.click(requireHtmlElement(inactiveButtons.at(-1), 'inactive button'));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'bulk status failed',
          variant: 'destructive',
        }),
      );
    });
  });

  it('affiche un toast d’erreur quand la suppression en masse échoue', async () => {
    queryState.members = [
      {
        email: 'bulk.delete.error@example.com',
        firstName: 'Bulk',
        lastName: 'DeleteError',
        status: 'active',
      },
    ];
    queryState.membersTotal = 1;
    apiPostMock.mockRejectedValueOnce(new Error('bulk delete failed'));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk DeleteError'));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer 1 membre(s)' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'bulk delete failed',
          variant: 'destructive',
        }),
      );
    });
  });

  it('gère la pagination précédente/suivante', () => {
    queryState.members = Array.from({ length: 20 }, (_, i) => ({
      email: `pager${i}@example.com`,
      firstName: `Pager${i}`,
      lastName: 'Member',
      status: 'active',
    }));
    queryState.membersTotal = 60;

    render(<AdminMembersPage />);

    expect(screen.getByText('Page 1 sur 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText('Page 2 sur 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }));
    expect(screen.getByText('Page 1 sur 3')).toBeTruthy();
  });
});
