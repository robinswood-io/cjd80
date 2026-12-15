import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type AdminMembersPageType from '@/app/(protected)/admin/members/page';
import * as realApiClient from '@/lib/api/client';
import { createIsolatedRequire, expectAny, loadIsolatedModule } from '../../../utils/bun-test-compat';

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
    useRouter: () => ({ replace: vi.fn() }),
    useSearchParams: () => ({ get: () => null }),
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
    }: {
      children: ReactNode;
      onClick?: (event: React.MouseEvent<HTMLTableCellElement>) => void;
      colSpan?: number;
    }) => (
      <td onClick={onClick} colSpan={colSpan}>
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
    Label: ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor}>{children}</label>,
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

describe('AdminMembersPage iteration11 coverage - remaining branches', () => {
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

    apiPatchMock.mockResolvedValue({ success: true });
    apiPostMock.mockResolvedValue({ success: true });
    apiGetMock.mockResolvedValue({ success: true });
    apiDeleteMock.mockResolvedValue({ success: true });
  });

  it('couvre la suppression de tag confirmée (handleDeleteTag mutate)', async () => {
    queryState.tags = [
      {
        id: 'tag-delete-11',
        name: 'Prioritaire',
        color: '#ef4444',
        createdAt: '2026-01-01T00:00:00.000Z',
        _count: { assignments: 1 },
      },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Gérer les tags' }));

    const tagRow = requireHtmlElement(screen.getByText('Prioritaire').closest('tr'), 'tag row');
    const rowButtons = within(tagRow).getAllByRole('button');
    fireEvent.click(requireHtmlElement(rowButtons[1], 'delete tag button'));

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => {
      expect(apiDeleteMock).toHaveBeenCalledWith('/api/admin/tags/tag-delete-11');
    });
  });

  it('couvre getUnifiedStatus fallback vide quand statut inconnu sans prospectionStatus', () => {
    queryState.members = [
      {
        email: 'unknown-status@example.com',
        firstName: 'Myst',
        lastName: 'Ery',
        status: 'other',
      },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    const row = requireHtmlElement(screen.getByText('unknown-status@example.com').closest('tr'), 'member row');
    const badges = within(row).getAllByTestId('member-status-badge');
    const firstBadge = requireHtmlElement(badges[0], 'status badge');
    expect(firstBadge.textContent ?? '').toBe('');
  });

  it('couvre le retour anticipé bulk subscription si type absent', async () => {
    queryState.members = [
      { email: 'no-type@example.com', firstName: 'No', lastName: 'Type', status: 'active' },
    ];
    queryState.membersTotal = 1;

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner No Type'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Assigner la cotisation' }));

    expect(apiPostMock).not.toHaveBeenCalledWith(
      '/api/admin/members/bulk-subscription',
      expect.anything(),
    );
  });

  it('améliore les branches adjacentes via succès bulk subscription', async () => {
    queryState.members = [
      { email: 'bulk-success@example.com', firstName: 'Bulk', lastName: 'Success', status: 'active' },
    ];
    queryState.membersTotal = 1;
    queryState.subscriptionTypes = [
      { id: 'sub-month-11', name: 'Mensuel', amountInCents: 1000, durationType: 'monthly' },
    ];

    render(<AdminMembersPage />);

    fireEvent.click(screen.getByLabelText('Sélectionner Bulk Success'));
    fireEvent.click(screen.getByRole('button', { name: 'Cotisation' }));
    fireEvent.click(screen.getByText('Mensuel — 10 €/mois'));
    fireEvent.click(screen.getByRole('button', { name: 'Assigner la cotisation' }));

    await waitFor(() => {
      expect(apiPostMock).toHaveBeenCalledWith('/api/admin/members/bulk-subscription', {
        emails: ['bulk-success@example.com'],
        subscriptionTypeId: 'sub-month-11',
        startDate: expectAny(String),
        paymentMethod: undefined,
      });
    });

    expect(invalidateQueriesMock).toHaveBeenCalled();
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Cotisations assignées',
      }),
    );
  });
});

