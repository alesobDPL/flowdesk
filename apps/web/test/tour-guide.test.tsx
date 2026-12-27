import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import type { DemoIdentity, SessionInfo, TourState } from '@flowdesk/shared';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import es from '../messages/es.json';
import { AppShell } from '../src/components/app-shell';
import { approver, employee, technician } from './helpers/request';

const route = vi.hoisted(() => ({
  pathname: '/app/requests',
  replace: vi.fn(),
}));
vi.mock('../src/i18n/navigation', () => ({
  useRouter: () => ({ replace: route.replace }),
  usePathname: () => route.pathname,
  Link: ({
    href,
    children,
    ...props
  }: Omit<ComponentProps<'a'>, 'href'> & {
    href: string | { pathname: string; params: { id: string } };
    children: ReactNode;
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : href.pathname.replace('[id]', href.params.id)
      }
      {...props}
    >
      {children}
    </a>
  ),
}));
vi.mock('next/navigation', () => ({ useParams: () => ({}) }));

const users = { employee, approver, it_agent: technician };
const roles = {
  employee: 'requester',
  approver: 'approver',
  it_agent: 'it_agent',
} as const;
const sessionFor = (identity: DemoIdentity): SessionInfo => ({
  activeIdentity: identity,
  user: users[identity],
  roles: [roles[identity]],
  identities: (['employee', 'approver', 'it_agent'] as const).map((each) => ({
    identity: each,
    user: users[each],
  })),
  expiresAt: '2099-11-22T20:00:00Z',
});

const emptyTour: TourState = {
  created: false,
  decided: false,
  assigned: false,
  completed: false,
  request: null,
};
const pendingTour: TourState = {
  ...emptyTour,
  created: true,
  request: { id: 'tracked', code: 'FD-0006', status: 'pending_approval' },
};

const failure = () =>
  Response.json(
    { error: { code: 'INTERNAL_ERROR', message: '', details: {} } },
    { status: 500 },
  );

beforeAll(() => {
  // jsdom lacks the pointer and scroll APIs that the Radix select calls.
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  route.replace.mockClear();
  route.pathname = '/app/requests';
});

function show({
  tour = () => Promise.resolve(Response.json(pendingTour)),
  change,
  identity = 'employee',
}: {
  tour?: () => Promise<Response>;
  // Returning nothing lets the switch succeed.
  change?: (identity: DemoIdentity) => Promise<Response> | undefined;
  identity?: DemoIdentity;
} = {}) {
  let active = identity;
  const fetch = vi.fn((path: string, init?: RequestInit) => {
    if (path === '/api/v1/demo/tour') return tour();
    if (path === '/api/v1/session/identity') {
      const next = (
        JSON.parse(init?.body as string) as { identity: DemoIdentity }
      ).identity;
      const answer = change?.(next);
      if (answer) return answer;
      active = next;
    }
    return Promise.resolve(Response.json(sessionFor(active)));
  });
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  const tree = () => (
    <NextIntlClientProvider locale="es" messages={es}>
      <QueryClientProvider client={client}>
        <AppShell>
          <h1>Contenido</h1>
        </AppShell>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
  const view = render(tree());
  const changes = () =>
    fetch.mock.calls.filter(([path]) => path === '/api/v1/session/identity');
  return { fetch, changes, rerender: () => view.rerender(tree()) };
}

const region = () => screen.findByRole('region', { name: es.guide.label });
const progress = (step: number) =>
  es.guide.progress.replace('{step}', String(step));
const toApprover = es.guide.messages.toApprover.replace('{code}', 'FD-0006');
const switchName = es.guide.switchTo.replace('{name}', approver.displayName);
const switchButton = async () =>
  within(await region()).findByRole('button', { name: switchName });
const selector = () =>
  screen.getByRole<HTMLButtonElement>('combobox', { name: es.app.viewingAs });
async function selectApprover() {
  await userEvent.click(selector());
  await userEvent.click(
    await screen.findByRole('option', {
      name: new RegExp(`· ${es.app.identities.approver}$`),
    }),
  );
}

it('shows one step in a named region outside main with one live region', async () => {
  show();
  const guide = await region();
  expect(await within(guide).findByText(progress(4))).toBeDefined();
  expect(screen.getByRole('main').contains(guide)).toBe(false);
  const live = guide.querySelectorAll('[aria-live]');
  expect(live).toHaveLength(1);
  expect(live[0]!.getAttribute('aria-live')).toBe('polite');
  expect(live[0]!.textContent).toBe(toApprover);
});

it('links to the destination and drops the button once there', async () => {
  show({ identity: 'approver' });
  const guide = await region();
  const link = await within(guide).findByRole('link', {
    name: es.guide.goToRequest.replace('{code}', 'FD-0006'),
  });
  expect(link.getAttribute('href')).toBe('/app/requests/tracked');

  cleanup();
  route.pathname = '/app/requests/new';
  show({ tour: () => Promise.resolve(Response.json(emptyTour)) });
  const atForm = await region();
  expect(
    await within(atForm).findByText(es.guide.messages.create),
  ).toBeDefined();
  expect(within(atForm).queryByRole('link')).toBeNull();
  expect(within(atForm).getAllByRole('button')).toHaveLength(1);
});

it('links to the form from another screen', async () => {
  show({ tour: () => Promise.resolve(Response.json(emptyTour)) });
  const link = await within(await region()).findByRole('link', {
    name: es.guide.goToForm,
  });
  expect(link.getAttribute('href')).toBe('/app/requests/new');
});

it('stays collapsed while the visitor navigates', async () => {
  const { rerender } = show();
  const guide = await region();
  const instruction = await within(guide).findByText(toApprover);
  await switchButton();
  const toggle = within(guide).getByRole('button', { name: es.guide.toggle });
  expect(toggle.getAttribute('aria-expanded')).toBe('true');

  await userEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(instruction.closest('[hidden]')).not.toBeNull();
  expect(within(guide).queryByRole('button', { name: switchName })).toBeNull();

  route.pathname = '/app/approvals';
  rerender();
  const after = await region();
  expect(
    within(after)
      .getByRole('button', { name: es.guide.toggle })
      .getAttribute('aria-expanded'),
  ).toBe('false');
  expect(within(after).queryByRole('button', { name: switchName })).toBeNull();
});

it('reserves its place while the tour loads', async () => {
  show({ tour: () => new Promise(() => {}) });
  expect(within(await region()).getByText(es.common.loading)).toBeDefined();
});

it('disappears when the tour query fails and leaves the screen usable', async () => {
  let respond: (response: Response) => void = () => {};
  show({
    tour: () =>
      new Promise((resolve) => {
        respond = resolve;
      }),
  });
  await region();
  respond(failure());
  await waitFor(() =>
    expect(screen.queryByRole('region', { name: es.guide.label })).toBeNull(),
  );
  expect(
    within(screen.getByRole('main')).getByRole('heading', {
      name: 'Contenido',
    }),
  ).toBeDefined();
});

it('shows its own error and enables the button again when a change fails', async () => {
  show({ change: () => Promise.resolve(failure()) });
  const button = await switchButton();
  await userEvent.click(button);
  const alert = await within(await region()).findByRole('alert');
  expect(alert.textContent).toBe(es.errors.INTERNAL_ERROR);
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect((button as HTMLButtonElement).disabled).toBe(false);
  expect(route.replace).not.toHaveBeenCalled();
});

it.each([
  ['guide', 'selector'],
  ['selector', 'guide'],
] as const)(
  'drops the %s error once the %s changes identity',
  async (first, second) => {
    const controls = {
      guide: async () => userEvent.click(await switchButton()),
      selector: selectApprover,
    };
    let attempts = 0;
    const { changes } = show({
      change: () => (++attempts === 1 ? Promise.resolve(failure()) : undefined),
    });
    await switchButton();

    await controls[first]();
    expect((await screen.findByRole('alert')).textContent).toBe(
      es.errors.INTERNAL_ERROR,
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    await controls[second]();
    await waitFor(() =>
      expect(route.replace).toHaveBeenCalledWith('/app/approvals'),
    );
    expect(changes()).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(selector().getAttribute('aria-describedby')).toBeNull();
  },
);

it('goes to the role list once the change ends', async () => {
  show();
  await userEvent.click(await switchButton());
  await waitFor(() =>
    expect(route.replace).toHaveBeenCalledWith('/app/approvals'),
  );
  expect(route.replace).toHaveBeenCalledTimes(1);
});

it('both identity controls lock together when the guide starts', async () => {
  const { changes } = show({ change: () => new Promise(() => {}) });
  const button = await switchButton();
  await userEvent.click(button);
  await waitFor(() => expect(selector().disabled).toBe(true));
  expect((button as HTMLButtonElement).disabled).toBe(true);
  await userEvent.click(button);
  await userEvent.click(selector());
  expect(screen.queryByRole('option')).toBeNull();
  expect(changes()).toHaveLength(1);
});

it('both identity controls lock together when the selector starts', async () => {
  const { changes } = show({ change: () => new Promise(() => {}) });
  const button = (await switchButton()) as HTMLButtonElement;
  await selectApprover();
  await waitFor(() => expect(button.disabled).toBe(true));
  expect(selector().disabled).toBe(true);
  await userEvent.click(button);
  expect(changes()).toHaveLength(1);
});
