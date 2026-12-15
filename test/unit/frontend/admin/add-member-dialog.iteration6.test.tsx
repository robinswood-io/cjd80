import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'bun:test';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as AddMemberDialogModule from '@/app/(protected)/admin/members/add-member-dialog';
import type { PendingConnection } from '@/components/network/NetworkSection';
import type { SiretCompanyData } from '@/components/ui/siret-search';
import {
  asRecord,
  createIsolatedRequire,
  loadIsolatedModule,
} from '../../../utils/bun-test-compat';

type MutationMode = 'success' | 'error';

type QueryInvalidateArgs = {
  queryKey: readonly string[] | string[];
};

type ToastPayload = {
  title: string;
  description?: string;
  variant?: 'destructive';
};

type MutationOptions = {
  mutationFn: (variables: Record<string, unknown>) => Promise<unknown>;
  onSuccess?: (data: unknown, variables: Record<string, unknown>) => void | Promise<void>;
  onError?: (error: Error) => void;
};

const mocks: {
  mutationMode: MutationMode;
  toast: ReturnType<typeof vi.fn<(payload: ToastPayload) => void>>;
  invalidateQueries: ReturnType<typeof vi.fn<(args: QueryInvalidateArgs) => void>>;
  apiPost: ReturnType<typeof vi.fn<(url: string, payload: Record<string, unknown>) => Promise<unknown>>>;
  administrators: Array<{ email: string; firstName?: string; lastName?: string; role: string }>;
} = {
  mutationMode: 'success',
  toast: vi.fn<(payload: ToastPayload) => void>(),
  invalidateQueries: vi.fn<(args: QueryInvalidateArgs) => void>(),
  apiPost: vi.fn<(url: string, payload: Record<string, unknown>) => Promise<unknown>>(),
  administrators: [
    {
      email: 'admin@example.com',
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin',
    },
    {
      email: 'fallback@example.com',
      role: 'admin',
    },
  ],
};

const SelectContext = React.createContext<{
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}>({});

const cjsRequire = createIsolatedRequire(import.meta.url, {
  '@/hooks/use-auth': () => ({
    useAuth: () => ({ user: { email: 'owner@example.com' } }),
  }),
  '@/hooks/use-toast': () => ({
    useToast: () => ({ toast: mocks.toast }),
  }),
  '@/lib/api/client': () => ({
    queryKeys: {
      admin: {
        administrators: {
          list: () => ['administrators'],
        },
      },
      members: {
        all: ['members'],
      },
    },
    api: {
      get: () =>
        Promise.resolve({
          success: true,
          data: mocks.administrators,
        }),
      post: (url: string, payload: Record<string, unknown>) => {
        void mocks.apiPost(url, payload);
        if (url === '/api/admin/members' && mocks.mutationMode === 'error') {
          return Promise.reject(new Error('API failure'));
        }
        return Promise.resolve({ success: true });
      },
    },
  }),
  '@tanstack/react-query': () => ({
    ...realReactQuery,
    useQueryClient: () => ({
      invalidateQueries: mocks.invalidateQueries,
    }),
    useQuery: () => ({
      data: { data: mocks.administrators },
      isLoading: false,
      error: null,
    }),
    useMutation: (options: MutationOptions) => ({
      isPending: false,
      mutate: (variables: Record<string, unknown>) => {
        void options
          .mutationFn(variables)
          .then((data) => options.onSuccess?.(data, variables))
          .catch((error: unknown) => {
            const normalizedError = error instanceof Error ? error : new Error('Mutation failed');
            options.onError?.(normalizedError);
          });
      },
    }),
  }),
  '@/components/ui/dialog': () => ({
    Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
      open ? <div data-testid="dialog-root">{children}</div> : null,
    DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  }),
  '@/components/ui/button': () => ({
    Button: ({
      children,
      onClick,
      disabled,
      type,
      className,
    }: {
      children: React.ReactNode;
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
  '@/components/ui/input': () => ({
    Input: ({
      id,
      value,
      type,
      disabled,
      onChange,
    }: {
      id?: string;
      value?: string;
      type?: string;
      disabled?: boolean;
      onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
    }) => <input id={id} value={value} type={type} disabled={disabled} onChange={onChange} />,
  }),
  '@/components/ui/textarea': () => ({
    Textarea: ({
      id,
      value,
      disabled,
      rows,
      onChange,
    }: {
      id?: string;
      value?: string;
      disabled?: boolean;
      rows?: number;
      onChange?: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
    }) => <textarea id={id} value={value} disabled={disabled} rows={rows} onChange={onChange} />,
  }),
  '@/components/ui/label': () => ({
    Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
      <label htmlFor={htmlFor}>{children}</label>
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
      children: React.ReactNode;
    }) => <SelectContext.Provider value={{ value, onValueChange }}>{children}</SelectContext.Provider>,
    SelectTrigger: ({ children, id }: { children: React.ReactNode; id?: string }) => <button id={id}>{children}</button>,
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = React.useContext(SelectContext);
      return <span>{ctx.value ?? placeholder ?? ''}</span>;
    },
    SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectLabel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectItem: ({
      children,
      value,
    }: {
      children: React.ReactNode;
      value: string;
    }) => {
      const ctx = React.useContext(SelectContext);
      return (
        <button type="button" onClick={() => ctx.onValueChange?.(value)}>
          {children}
        </button>
      );
    },
  }),
  '@/components/ui/popover': () => ({
    Popover: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    PopoverContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    PopoverTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  }),
  '@/components/ui/calendar': () => ({
    Calendar: ({ onSelect }: { onSelect?: (date: Date | undefined) => void }) => (
      <button type="button" data-testid="calendar" onClick={() => onSelect?.(new Date('2026-06-15T00:00:00.000Z'))}>
        calendar-select
      </button>
    ),
  }),
  '@/components/network/NetworkSection': () => ({
    NetworkSection: ({
      value,
      onChange,
    }: {
      value: PendingConnection[];
      onChange: (connections: PendingConnection[]) => void;
    }) => (
      <button
        type="button"
        onClick={() =>
          onChange([
            ...value,
            {
              email: 'mentor@example.com',
              type: 'patron',
              firstName: 'Mentor',
              lastName: 'One',
              company: 'Mentor Corp',
            },
          ])
        }
      >
        add-network-connection
      </button>
    ),
  }),
  '@/components/ui/siret-search': () => ({
    SiretSearch: ({
      onSelect,
    }: {
      onSelect: (data: SiretCompanyData) => void;
      disabled?: boolean;
    }) => (
      <button
        type="button"
        onClick={() =>
          onSelect({
            company: 'ACME SAS',
            city: 'Lille',
            postalCode: '59000',
            department: 'Nord',
            sector: 'Conseil',
          })
        }
      >
        siret-fill
      </button>
    ),
  }),
});

const { AddMemberDialog } = loadIsolatedModule<typeof AddMemberDialogModule>(
  cjsRequire,
  '@/app/(protected)/admin/members/add-member-dialog',
  ['AddMemberDialog'],
);

function getInputValueByLabel(label: string): string {
  const element = screen.getByLabelText(label);
  if (!(element instanceof HTMLInputElement)) {
    throw new Error(`Expected HTMLInputElement for label "${label}"`);
  }
  return element.value;
}

describe('AddMemberDialog iteration6', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mutationMode = 'success';
  });

  it('maps pipeline defaultStatus to prospect mode and proposed payload', async () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(<AddMemberDialog open onOpenChange={onOpenChange} defaultStatus="R1" />);

    expect(screen.getByText('Ajouter un prospect')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ajouter le prospect' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Prénom *'), { target: { value: 'Jean' } });
    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Prospect' } });
    fireEvent.change(screen.getByLabelText('Email *'), { target: { value: 'jean.prospect@example.com' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le prospect' }));

    await waitFor(() => {
      expect(mocks.apiPost).toHaveBeenCalledWith(
        '/api/admin/members',
        expect.objectContaining({
          firstName: 'Jean',
          lastName: 'Prospect',
          email: 'jean.prospect@example.com',
          status: 'proposed',
          prospectionStatus: 'R1',
        }),
      );
    });
  });

  it('allows clearing pipeline step to none and keeps explicit non-pipeline status', async () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(<AddMemberDialog open onOpenChange={onOpenChange} defaultStatus="inactive" />);

    fireEvent.click(screen.getByRole('button', { name: 'Aucune (membre actif)' }));

    fireEvent.change(screen.getByLabelText('Prénom *'), { target: { value: 'Alice' } });
    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Inactive' } });
    fireEvent.change(screen.getByLabelText('Email *'), { target: { value: 'alice.inactive@example.com' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le membre' }));

    await waitFor(() => {
      const memberCalls = mocks.apiPost.mock.calls.filter((call) => call[0] === '/api/admin/members');
      expect(memberCalls.length).toBeGreaterThan(0);
      const lastCall = memberCalls.at(-1);
      expect(lastCall).toBeDefined();
      if (!lastCall) {
        throw new Error('Expected member call');
      }
      const payload = asRecord(lastCall[1]);
      expect(payload).toMatchObject({
        firstName: 'Alice',
        lastName: 'Inactive',
        email: 'alice.inactive@example.com',
        status: 'inactive',
      });
      expect(payload['prospectionStatus']).toBeUndefined();
    });
  });

  it('applies SIRET data and creates pending network connections after member creation', async () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(<AddMemberDialog open onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'siret-fill' }));

    expect(getInputValueByLabel('Entreprise')).toBe('ACME SAS');
    expect(getInputValueByLabel('Ville')).toBe('Lille');
    expect(getInputValueByLabel('Code postal')).toBe('59000');
    expect(getInputValueByLabel('Département')).toBe('Nord');
    expect(getInputValueByLabel("Secteur d'activité")).toBe('Conseil');

    fireEvent.click(screen.getByRole('button', { name: 'add-network-connection' }));

    fireEvent.change(screen.getByLabelText('Prénom *'), { target: { value: 'Marc' } });
    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Durand' } });
    fireEvent.change(screen.getByLabelText('Email *'), { target: { value: 'marc.durand@example.com' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le membre' }));

    await waitFor(() => {
      expect(mocks.apiPost).toHaveBeenCalledWith(
        '/api/network',
        {
          ownerEmail: 'marc.durand@example.com',
          ownerType: 'member',
          connectedEmail: 'mentor@example.com',
          connectedType: 'patron',
        },
      );
    });
  });

  it('couvre les sélections SONCAS/responsable/statut/pipeline et la date de RDV', async () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(<AddMemberDialog open onOpenChange={onOpenChange} />);

    fireEvent.change(screen.getByLabelText('Prénom *'), { target: { value: 'Sonia' } });
    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Profile' } });
    fireEvent.change(screen.getByLabelText('Email *'), { target: { value: 'sonia.profile@example.com' } });
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Notes enrichies' } });

    fireEvent.click(screen.getByText('Sympathie'));
    fireEvent.click(screen.getByText('Admin User'));
    fireEvent.click(screen.getByText('Inactif'));
    fireEvent.click(screen.getByText('Qualification'));

    const calendarButtons = screen.getAllByTestId('calendar');
    const lastCalendarButton = calendarButtons.at(-1);
    expect(lastCalendarButton).toBeDefined();
    if (!lastCalendarButton) {
      throw new Error('Expected calendar button');
    }
    fireEvent.click(lastCalendarButton);

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le membre' }));

    await waitFor(() => {
      expect(mocks.apiPost).toHaveBeenCalledWith(
        '/api/admin/members',
        expect.objectContaining({
          firstName: 'Sonia',
          lastName: 'Profile',
          email: 'sonia.profile@example.com',
          notes: 'Notes enrichies',
          soncasProfile: 'Sympathie',
          assignedTo: 'admin@example.com',
          status: 'inactive',
          prospectionStatus: 'Qualification',
          meetingDate: '2026-06-15T00:00:00.000Z',
        }),
      );
    });
  });
});
