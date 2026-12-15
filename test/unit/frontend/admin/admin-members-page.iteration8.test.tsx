import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import AdminMembersPageType from '@/app/(protected)/admin/members/page';
import * as realApiClient from '@/lib/api/client';
import { createIsolatedRequire, loadIsolatedModule } from '../../../utils/bun-test-compat';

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
      replace: vi.fn(),
    }),
    useSearchParams: () => ({
      get: () => null,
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
    Badge: ({ children }: { children: ReactNode }) => <span data-testid="member-status-badge">{children}</span>,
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
    SelectTrigger: ({ children, className }: { children: ReactNode; className?: string }) => (
      <button type="button" className={className}>
        {children}
      </button>
    ),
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
    MemberDetailsSheet: () => null,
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

      return { data: undefined, isLoading: false, error: null };
    }),
    useMutation: vi.fn((options: MutationOptions) => {
      const idx = mutationState.index % 6;
      mutationState.index += 1;
      const pendingMap = [
        mutationState.createTagPending,
        mutationState.updateTagPending,
        mutationState.deleteTagPending,
        mutationState.updatePending,
        mutationState.deletePending,
        mutationState.convertPending,
      ];
      const isPending = pendingMap[idx] ?? false;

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
        isPending,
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

describe('AdminMembersPage iteration8 coverage', () => {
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

    apiPatchMock.mockResolvedValue({ success: true });
    apiPostMock.mockResolvedValue({ success: true });
    apiGetMock.mockResolvedValue({ success: true });
    apiDeleteMock.mockResolvedValue({ success: true });
  });

  it('couvre plusieurs labels de badge de statut (inactive, R2, default)', () => {
    queryState.members = [
      { email: 'inactive@example.com', firstName: 'Ina', lastName: 'Ctive', status: 'inactive' },
      { email: 'r2@example.com', firstName: 'Pipe', lastName: 'R2', status: 'other', prospectionStatus: 'R2' },
      { email: 'custom@example.com', firstName: 'Cus', lastName: 'Tom', status: 'other', prospectionStatus: 'CUSTOM' },
    ];
    queryState.membersTotal = 3;

    render(<AdminMembersPage />);

    const badges = screen.getAllByTestId('member-status-badge');
    const labels = badges.map((badge) => badge.textContent?.trim() ?? '');

    expect(labels).toContain('Inactif');
    expect(labels).toContain('R2');
    expect(labels).toContain('CUSTOM');
  });

  it('couvre les statuts prospection restants du switch (Qualification -> Signé)', () => {
    queryState.members = [
      { email: 'qualif@example.com', firstName: 'Q', lastName: 'One', status: 'other', prospectionStatus: 'Qualification' },
      { email: 'r1@example.com', firstName: 'R', lastName: 'One', status: 'other', prospectionStatus: 'R1' },
      { email: 'contract@example.com', firstName: 'C', lastName: 'One', status: 'other', prospectionStatus: 'Contractualisation' },
      { email: 'hors-cible@example.com', firstName: 'H', lastName: 'One', status: 'other', prospectionStatus: 'Hors cible' },
      { email: 'reflexion@example.com', firstName: 'E', lastName: 'One', status: 'other', prospectionStatus: 'En réflexion' },
      { email: 'refuse@example.com', firstName: 'R', lastName: 'Two', status: 'other', prospectionStatus: 'Refusé' },
      { email: 'signe@example.com', firstName: 'S', lastName: 'One', status: 'other', prospectionStatus: 'Signé' },
    ];
    queryState.membersTotal = queryState.members.length;

    render(<AdminMembersPage />);

    const labels = screen
      .getAllByTestId('member-status-badge')
      .map((badge) => badge.textContent?.trim() ?? '');

    expect(labels).toContain('Qualification');
    expect(labels).toContain('R1');
    expect(labels).toContain('Contractualisation');
    expect(labels).toContain('Hors cible');
    expect(labels).toContain('En réflexion');
    expect(labels).toContain('Refusé');
    expect(labels).toContain('Signé');
  });

  it('affiche un toast d’erreur quand l’assignation de cotisation en masse échoue', async () => {
    queryState.members = [
      { email: 'bulk.sub.error@example.com', firstName: 'Bulk', lastName: 'SubError', status: 'active' },
    ];
    queryState.membersTotal = 1;
    queryState.subscriptionTypes = [
      { id: 'sub-month', name: 'Mensuel', amountInCents: 1000, durationType: 'monthly' },
    ];
    apiPostMock.mockRejectedValueOnce(new Error('assign failed'));

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk SubError'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));
    fireEvent.click(screen.getByText('Mensuel — 10 €/mois'));
    fireEvent.change(screen.getByLabelText('Date de début'), { target: { value: '2026-06-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assigner la cotisation' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Erreur',
          description: 'assign failed',
          variant: 'destructive',
        }),
      );
    });
  });

  it('affiche l’état pending de création tag dans le bouton du formulaire', async () => {
    mutationState.createTagPending = true;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer un tag' }));

    expect(screen.getByText('Traitement en cours...')).toBeTruthy();
  });

  it('affiche l’alerte suppression tag avec pluriel et état pending', async () => {
    queryState.tags = [
      {
        id: 'tag-pending-delete',
        name: 'Partenaires',
        color: '#ef4444',
        createdAt: '2026-01-01T00:00:00.000Z',
        _count: { assignments: 2 },
      },
    ];
    mutationState.deleteTagPending = true;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));
    const tagRow = requireHtmlElement(screen.getByText('Partenaires').closest('tr'), 'tag row');
    const buttons = within(tagRow).getAllByRole('button');
    fireEvent.click(requireHtmlElement(buttons[1], 'delete tag button'));

    const deleteTitle = screen.getByText('Supprimer le tag ?');
    expect(deleteTitle).toBeTruthy();
    const warning = document.querySelector('.text-warning-dark');
    expect(warning?.textContent?.includes('membres.')).toBe(true);
    expect(screen.getByText('Suppression...')).toBeTruthy();
  });
});
