import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type ProspectsPageType from '@/app/(protected)/admin/prospects/page';
import { createIsolatedRequire, loadIsolatedModule } from '../../../utils/bun-test-compat';

type ProspectionStage =
  | 'Qualification'
  | 'R1'
  | 'R2'
  | 'Contractualisation'
  | 'Hors cible'
  | 'En réflexion'
  | 'Refusé'
  | 'Signé';

interface Member {
  email: string;
  firstName: string;
  lastName: string;
  company?: string;
  phone?: string;
  role?: string;
  city?: string;
  department?: string;
  notes?: string;
  status: string;
  prospectionStatus?: ProspectionStage | null;
  firstContactDate?: string | null;
  appointmentDate?: string | null;
  soncasProfile?: string | null;
  assignedTo?: string | null;
}

type MutationVariables = { email: string; prospectionStatus: string };

type MutationOptions = {
  mutationFn: (variables: MutationVariables) => Promise<unknown>;
  onSuccess?: (data: unknown, variables: MutationVariables) => void;
  onError?: () => void;
};

type QueryOptions = {
  queryKey: unknown[];
};

const mocks: {
  push: ReturnType<typeof vi.fn<(path: string) => void>>;
  toast: ReturnType<typeof vi.fn<(opts: Record<string, unknown>) => void>>;
  invalidateQueries: ReturnType<typeof vi.fn<(opts: { queryKey: string[] }) => void>>;
  patch: ReturnType<typeof vi.fn<(url: string, body: Record<string, unknown>) => Promise<{ success: boolean }>>>;
  prospectsLoading: boolean;
  mutationMode: 'success' | 'error';
  members: Member[];
} = {
  push: vi.fn<(path: string) => void>(),
  toast: vi.fn<(opts: Record<string, unknown>) => void>(),
  invalidateQueries: vi.fn<(opts: { queryKey: string[] }) => void>(),
  patch: vi.fn<(url: string, body: Record<string, unknown>) => Promise<{ success: boolean }>>(),
  prospectsLoading: false,
  mutationMode: 'success',
  members: [],
};

const SelectContext = React.createContext<{
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}>({});

const cjsRequire = createIsolatedRequire(import.meta.url, {
  'next/navigation': () => ({
    useRouter: () => ({ push: mocks.push }),
  }),
  '@/hooks/use-toast': () => ({
    useToast: () => ({ toast: mocks.toast }),
  }),
  '@/contexts/FeatureConfigContext': () => ({
    useFeatureConfig: () => ({
      isFeatureEnabled: () => true,
    }),
  }),
  '@/lib/api/client': () => ({
    api: {
      get: (url: string): Promise<unknown> => {
        if (url === '/api/admin/administrators') {
          return Promise.resolve({ success: true, data: [] });
        }

        if (url === '/api/admin/members') {
          return Promise.resolve({
            success: true,
            data: mocks.members,
            pagination: { total: mocks.members.length, page: 1, limit: 500, totalPages: 1 },
          });
        }

        return Promise.reject(new Error(`Unexpected GET URL: ${url}`));
      },
      patch: (url: string, body: Record<string, unknown>) => mocks.patch(url, body),
    },
  }),
  '@tanstack/react-query': () => ({
    ...realReactQuery,
    useQueryClient: () => ({
      invalidateQueries: mocks.invalidateQueries,
    }),
    useQuery: (options: QueryOptions) => {
      const firstKey = options.queryKey[0];
      if (firstKey === 'administrators') {
        return { data: { data: [] }, isLoading: false };
      }

      return {
        data: { data: mocks.members },
        isLoading: mocks.prospectsLoading,
      };
    },
    useMutation: (options: MutationOptions) => ({
      mutate: (variables: MutationVariables) => {
        if (mocks.mutationMode === 'error') {
          options.onError?.();
          return;
        }

        void options
          .mutationFn(variables)
          .then((result) => {
            options.onSuccess?.(result, variables);
            return result;
          })
          .catch(() => {
            options.onError?.();
          });
      },
    }),
  }),
  '@/components/ui/card': () => ({
    Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    CardTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  }),
  '@/components/ui/button': () => ({
    Button: ({
      children,
      onClick,
      title,
      type,
    }: {
      children: React.ReactNode;
      onClick?: () => void;
      title?: string;
      type?: 'button' | 'submit' | 'reset';
    }) => (
      <button type={type ?? 'button'} title={title} onClick={onClick}>
        {children}
      </button>
    ),
  }),
  '@/components/ui/input': () => ({
    Input: ({
      value,
      onChange,
      placeholder,
      className,
    }: {
      value?: string;
      onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
      placeholder?: string;
      className?: string;
    }) => <input value={value} onChange={onChange} placeholder={placeholder} className={className} />,
  }),
  '@/components/ui/badge': () => ({
    Badge: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  }),
  '@/components/ui/table': () => ({
    Table: ({ children }: { children: React.ReactNode }) => <table>{children}</table>,
    TableHeader: ({ children }: { children: React.ReactNode }) => <thead>{children}</thead>,
    TableBody: ({ children }: { children: React.ReactNode }) => <tbody>{children}</tbody>,
    TableRow: ({ children }: { children: React.ReactNode }) => <tr>{children}</tr>,
    TableHead: ({ children }: { children: React.ReactNode }) => <th>{children}</th>,
    TableCell: ({ children }: { children: React.ReactNode }) => <td>{children}</td>,
  }),
  '@/components/ui/select': () => ({
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value?: string;
      onValueChange?: (value: string) => void;
      children: React.ReactNode;
    }) => (
      <SelectContext.Provider value={{ value, onValueChange }}>
        <div>{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({
      children,
      onClick,
      className,
    }: {
      children: React.ReactNode;
      onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
      className?: string;
    }) => (
      <button type="button" onClick={onClick} className={className}>
        {children}
      </button>
    ),
    SelectValue: () => {
      const ctx = React.useContext(SelectContext);
      return <span>{ctx.value}</span>;
    },
    SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectItem: ({
      value,
      children,
      className,
    }: {
      value: string;
      children: React.ReactNode;
      className?: string;
    }) => {
      const ctx = React.useContext(SelectContext);
      return (
        <button type="button" className={className} onClick={() => ctx.onValueChange?.(value)}>
          {children}
        </button>
      );
    },
  }),
  '@/app/(protected)/admin/members/add-member-dialog': () => ({
    AddMemberDialog: ({
      open,
      onOpenChange,
    }: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
    }) => (
      <div>
        <span data-testid="add-member-dialog-state">{open ? 'open' : 'closed'}</span>
        <button type="button" onClick={() => onOpenChange(false)}>
          close-add-member-dialog
        </button>
      </div>
    ),
  }),
});

const { default: ProspectsPage } = loadIsolatedModule<{ default: typeof ProspectsPageType }>(
  cjsRequire,
  '@/app/(protected)/admin/prospects/page',
  ['default'],
);

function requireElement(element: HTMLElement | undefined, label: string): HTMLElement {
  if (!element) {
    throw new Error(`Expected element: ${label}`);
  }
  return element;
}

function requireColumn(column: HTMLDivElement | undefined, index: number): HTMLDivElement {
  if (!column) {
    throw new Error(`Expected column at index ${index}`);
  }
  return column;
}

function createDragData(): {
  dropEffect: string;
  effectAllowed: string;
  files: File[];
  items: DataTransferItem[];
  types: string[];
  clearData: ReturnType<typeof vi.fn>;
  getData: ReturnType<typeof vi.fn>;
  setData: ReturnType<typeof vi.fn>;
  setDragImage: ReturnType<typeof vi.fn>;
} {
  return {
    dropEffect: 'move',
    effectAllowed: 'move',
    files: [],
    items: [],
    types: [],
    clearData: vi.fn(),
    getData: vi.fn(),
    setData: vi.fn(),
    setDragImage: vi.fn(),
  };
}

function baseMembers(): Member[] {
  return [
    {
      email: 'alice@example.com',
      firstName: 'Alice',
      lastName: 'Martin',
      company: 'Acme',
      phone: '0601020304',
      status: 'inactive',
      prospectionStatus: 'Qualification',
      firstContactDate: '2026-03-20T00:00:00.000Z',
      appointmentDate: '2026-03-25T00:00:00.000Z',
      notes: 'Premier contact positif',
      assignedTo: 'lead@example.com',
    },
    {
      email: 'bob@example.com',
      firstName: 'Bob',
      lastName: 'Durand',
      status: 'inactive',
      prospectionStatus: 'Refusé',
    },
  ];
}

function getKanbanColumns(container: HTMLElement): HTMLDivElement[] {
  return Array.from(container.querySelectorAll('div.flex-shrink-0.w-72'))
    .filter((node): node is HTMLDivElement => node instanceof HTMLDivElement);
}

describe('ProspectsPage iteration 5', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prospectsLoading = false;
    mocks.mutationMode = 'success';
    mocks.members = baseMembers();
    mocks.patch.mockResolvedValue({ success: true });
  });

  it('shows kanban loading state branch when prospects are loading', () => {
    mocks.prospectsLoading = true;

    const { container } = render(<ProspectsPage />);

    expect(screen.queryByText('Archivés')).toBeNull();
    expect(container.querySelector('.animate-spin')).toBeTruthy();
  });

  it('shows table empty message for global and filtered empty branches', () => {
    mocks.members = [];

    render(<ProspectsPage />);
    fireEvent.click(screen.getByTitle('Vue tableau'));

    expect(screen.getByText('Aucun prospect trouvé')).toBeTruthy();
    expect(screen.getByText('Ajoutez des prospects depuis la page Membres')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Qualification' }));

    expect(screen.getByText('Aucun prospect avec ce statut')).toBeTruthy();
  });

  it('shows empty archived column message when no archived prospects', () => {
    mocks.members = [
      {
        email: 'alice@example.com',
        firstName: 'Alice',
        lastName: 'Martin',
        status: 'inactive',
        prospectionStatus: 'Qualification',
      },
    ];

    render(<ProspectsPage />);

    expect(screen.getByText('Aucun prospect archivé')).toBeTruthy();
  });

  it('prevents navigation while dragging and does not patch when dropped on same column', () => {
    const { container } = render(<ProspectsPage />);

    const card = screen.getByText('Alice Martin').closest('div[draggable="true"]');
    expect(card).toBeTruthy();
    if (!card) {
      throw new Error('Draggable card not found');
    }

    const dragData = createDragData();

    fireEvent.dragStart(card, { dataTransfer: dragData });
    if (card instanceof HTMLElement) {
      fireEvent.click(within(card).getByRole('button', { name: /Alice Martin/i }));
    }

    const columns = getKanbanColumns(container);
    expect(columns.length).toBeGreaterThan(0);
    fireEvent.drop(requireColumn(columns[0], 0), { dataTransfer: dragData });

    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.patch).not.toHaveBeenCalled();
  });

  it('updates status through drag and drop to next column and triggers default success toast', async () => {
    const { container } = render(<ProspectsPage />);

    const card = screen.getByText('Alice Martin').closest('div[draggable="true"]');
    expect(card).toBeTruthy();
    if (!card) {
      throw new Error('Draggable card not found');
    }

    const dragData = createDragData();

    fireEvent.dragStart(card, { dataTransfer: dragData });

    const columns = getKanbanColumns(container);
    expect(columns.length).toBeGreaterThan(1);
    fireEvent.drop(requireColumn(columns[1], 1), { dataTransfer: dragData });

    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledWith(
        '/api/admin/members/alice%40example.com',
        { prospectionStatus: 'R1' }
      );
      expect(mocks.toast).toHaveBeenCalledWith({ title: 'Phase mise à jour' });
    });
  });

  it('toggles active stage filter back to all when clicking the same stage twice', () => {
    render(<ProspectsPage />);

    fireEvent.click(screen.getByTitle('Vue tableau'));

    const qualificationLabel = requireElement(screen.getAllByText('Qualification')[0], 'Qualification label');
    const firstQualificationTile = qualificationLabel.closest('button');
    expect(firstQualificationTile).toBeTruthy();
    if (!firstQualificationTile) {
      throw new Error('Qualification summary tile not found');
    }

    fireEvent.click(firstQualificationTile);
    expect(screen.getByText('Filtré: Qualification')).toBeTruthy();

    const qualificationLabelActive = requireElement(
      screen.getAllByText('Qualification')[0],
      'Active qualification label',
    );
    const activeQualificationTile = qualificationLabelActive.closest('button');
    expect(activeQualificationTile).toBeTruthy();
    if (!activeQualificationTile) {
      throw new Error('Active qualification summary tile not found');
    }
    fireEvent.click(activeQualificationTile);
    expect(screen.queryByText('Filtré: Qualification')).toBeNull();
  });

  it('handles dragOver/dragLeave/drop with no dragging email and keeps state stable', () => {
    const { container } = render(<ProspectsPage />);

    const columns = getKanbanColumns(container);
    expect(columns.length).toBeGreaterThan(0);

    const firstColumn = requireColumn(columns[0], 0);
    const innerTarget = document.createElement('div');
    firstColumn.appendChild(innerTarget);

    fireEvent.dragOver(firstColumn, {
      dataTransfer: {
        dropEffect: 'none',
      },
    });
    expect(firstColumn.className).toContain('ring-2');

    const leaveInsideEvent = createEvent.dragLeave(firstColumn);
    Object.defineProperty(leaveInsideEvent, 'relatedTarget', { value: innerTarget });
    fireEvent(firstColumn, leaveInsideEvent);
    expect(firstColumn.className).toContain('ring-2');

    fireEvent.dragLeave(firstColumn, { relatedTarget: document.body });
    expect(firstColumn.className).not.toContain('ring-2');

    fireEvent.drop(firstColumn);
    expect(mocks.patch).not.toHaveBeenCalled();
  });

  it('navigates from cards and table name buttons but not from status trigger clicks', async () => {
    render(<ProspectsPage />);

    const activeCard = screen.getByText('Alice Martin').closest('div[draggable="true"]');
    expect(activeCard).toBeTruthy();
    if (!activeCard) {
      throw new Error('Active prospect card not found');
    }
    if (!(activeCard instanceof HTMLElement)) {
      throw new Error('Expected HTMLElement for active card');
    }

    fireEvent.click(within(activeCard).getByRole('button', { name: /Alice Martin/i }));
    expect(mocks.push).toHaveBeenCalledWith('/admin/members/alice%40example.com');

    fireEvent.click(
      requireElement(within(activeCard).getAllByRole('button', { name: 'Qualification' })[0], 'Qualification btn'),
    );
    expect(mocks.push).toHaveBeenCalledTimes(1);

    const archivedCard = screen.getByText('Bob Durand').closest('div.bg-white.rounded-lg');
    expect(archivedCard).toBeTruthy();
    if (!archivedCard) {
      throw new Error('Archived prospect card not found');
    }
    if (!(archivedCard instanceof HTMLElement)) {
      throw new Error('Expected HTMLElement for archived card');
    }

    fireEvent.click(within(archivedCard).getByRole('button', { name: /Bob Durand/i }));
    expect(mocks.push).toHaveBeenCalledWith('/admin/members/bob%40example.com');
    const pushCallsAfterArchivedClick = mocks.push.mock.calls.length;

    fireEvent.click(
      requireElement(within(archivedCard).getAllByRole('button', { name: 'Refusé' })[0], 'Refusé btn'),
    );
    expect(mocks.push).toHaveBeenCalledTimes(pushCallsAfterArchivedClick);
    fireEvent.click(
      requireElement(within(archivedCard).getAllByRole('button', { name: 'R1' })[0], 'R1 btn'),
    );

    fireEvent.click(screen.getByTitle('Vue tableau'));
    fireEvent.click(screen.getByRole('button', { name: 'Alice Martin' }));
    expect(mocks.push).toHaveBeenCalledWith('/admin/members/alice%40example.com');

    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledWith(
        '/api/admin/members/bob%40example.com',
        { prospectionStatus: 'R1' },
      );
    });
  });

  it('renders table fallback cells for null status and missing dates with singular counter', () => {
    mocks.members = [
      {
        email: 'solo@example.com',
        firstName: 'Solo',
        lastName: 'User',
        status: 'inactive',
        prospectionStatus: null,
        role: 'Consultant',
        city: 'Amiens',
      },
    ];

    render(<ProspectsPage />);
    fireEvent.click(screen.getByTitle('Vue tableau'));

    expect(screen.getByText('1 prospect')).toBeTruthy();
    expect(screen.getByText('Amiens')).toBeTruthy();
    expect(screen.getByText('Consultant')).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
  });
});
