import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import {
  addCalendarDays,
  APP_TIME_ZONE,
  todayIn,
  type DemoIdentity,
  type RequestAction,
  type RequestDetail,
  type RequestEventDto,
  type RequestStatus,
} from '@flowdesk/shared';
import { toast } from 'sonner';
import { afterEach, expect, it, vi } from 'vitest';
import es from '../messages/es.json';
import { Providers } from '../src/components/providers';
import DetailPage from '../src/app/[locale]/app/requests/[id]/page';
import { request, employee, approver, technician } from './helpers/request';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('../src/i18n/navigation', () => ({
  usePathname: () => '/app/requests/[id]',
  useRouter: () => ({ replace }),
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'request-id' }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  replace.mockClear();
});
function show() {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <Providers>
        <main>
          <DetailPage />
        </main>
      </Providers>
    </NextIntlClientProvider>,
  );
}

const users = {
  employee: { role: 'requester', user: employee },
  approver: { role: 'approver', user: approver },
  it_agent: { role: 'it_agent', user: technician },
} as const;

// A Response body can be read only once, so every call builds a new one.
function sessionResponse(identity: DemoIdentity = 'employee') {
  const { role, user } = users[identity];
  return Response.json({
    activeIdentity: identity,
    user,
    roles: [role],
    identities: [{ identity, user }],
    expiresAt: '2099-11-22T20:00:00Z',
  });
}

function stubDetail(
  detail: Partial<RequestDetail>,
  identity?: DemoIdentity,
): void {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation((path: string) =>
        Promise.resolve(
          path === '/api/v1/session'
            ? sessionResponse(identity)
            : Response.json({ ...request, ...detail }),
        ),
      ),
  );
}

it('hides the actions card when no action is available', async () => {
  stubDetail({ allowedActions: [] });
  show();
  const heading = await screen.findByRole('heading', { level: 1 });
  expect(heading.getAttribute('tabindex')).toBe('-1');
  expect(heading.id).not.toBe('');
  expect(
    screen.queryByRole('heading', { name: es.requestDetail.actions }),
  ).toBeNull();
  expect(
    screen.queryByRole('region', { name: es.requestDetail.actions }),
  ).toBeNull();
  expect(document.activeElement).not.toBe(heading);
});

it('renders the status badge exactly once inside main', async () => {
  stubDetail({});
  show();
  await screen.findByRole('heading', { level: 1 });
  const main = within(screen.getByRole('main'));
  const status = main.getAllByText(es.statuses.approved, { exact: true });
  expect(status).toHaveLength(1);
  expect(status[0]!.parentElement?.classList.contains('bg-blue-50')).toBe(true);
  const header = status[0]!.closest('header')!;
  const created = header.querySelector('time');
  expect(created?.dateTime).toBe(request.createdAt);
  expect(
    status[0]!.compareDocumentPosition(created!) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it.each([
  { action: 'complete', label: es.actions.complete, status: 'completed' },
  { action: 'reject', label: es.actions.reject, status: 'rejected' },
])(
  'moves focus to the heading after the last $action empties the actions',
  async ({ action, label, status }) => {
    let completed = false;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string, init: RequestInit) => {
        if (path === '/api/v1/session')
          return Promise.resolve(sessionResponse());
        if (init.method === 'POST') completed = true;
        return Promise.resolve(
          Response.json({
            ...request,
            assignee: action === 'complete' ? technician : null,
            completedBy: completed && action === 'complete' ? technician : null,
            status: completed
              ? status
              : action === 'complete'
                ? 'in_progress'
                : 'pending_approval',
            allowedActions: completed ? [] : [action],
          }),
        );
      }),
    );
    show();
    await userEvent.click(await screen.findByRole('button', { name: label }));
    const dialog = within(screen.getByRole('dialog'));
    if (action === 'reject')
      await userEvent.type(
        dialog.getByRole('textbox'),
        'No se necesita este acceso.',
      );
    await userEvent.click(dialog.getByRole('button', { name: label }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 1 }),
      ),
    );
    expect(
      screen.queryByRole('heading', { name: es.requestDetail.actions }),
    ).toBeNull();
  },
);

it('keeps the dialog locked until the last action and its refetch finish', async () => {
  let completed = false;
  let finishRefetch: ((value: Response) => void) | undefined;
  const result = {
    ...request,
    assignee: technician,
    completedBy: technician,
    status: 'completed',
    allowedActions: [],
  };
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((path: string, init: RequestInit) => {
      if (path === '/api/v1/session') return Promise.resolve(sessionResponse());
      if (init.method === 'POST') {
        completed = true;
        return Promise.resolve(Response.json(result));
      }
      if (completed)
        return new Promise<Response>((resolve) => {
          finishRefetch = resolve;
        });
      return Promise.resolve(
        Response.json({
          ...request,
          assignee: technician,
          status: 'in_progress',
          allowedActions: ['complete'],
        }),
      );
    }),
  );
  show();
  await userEvent.click(
    await screen.findByRole('button', { name: es.actions.complete }),
  );
  const dialog = screen.getByRole('dialog');
  await userEvent.click(
    within(dialog).getByRole('button', { name: es.actions.complete }),
  );
  await waitFor(() => expect(finishRefetch).toBeDefined());
  expect(screen.getByRole('dialog')).toBe(dialog);
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: es.app.cancel,
    }).disabled,
  ).toBe(true);
  expect(document.activeElement).not.toBe(
    document.getElementById('request-title'),
  );
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBe(dialog);
  finishRefetch?.(Response.json(result));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    ),
  );
});

it('renders the actual detail, people and history', async () => {
  stubDetail({
    assignee: technician,
    completedBy: technician,
    status: 'completed',
    allowedActions: [],
  });
  show();
  expect(
    await screen.findByRole('heading', { name: 'FD-0006 · Figma' }),
  ).toBeDefined();
  expect(screen.getByText(request.justification)).toBeDefined();
  expect(screen.getByText('Completada')).toBeDefined();
  expect(screen.getAllByText('Ana Torres')).toHaveLength(2);
  expect(screen.getByRole('heading', { name: 'Historial' })).toBeDefined();
});

it.each([403, 404])(
  'a real detail %s refreshes the identity and returns to its list',
  async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string) =>
        Promise.resolve(
          path === '/api/v1/session'
            ? Response.json({
                activeIdentity: 'it_agent',
                user: technician,
                roles: ['it_agent'],
                identities: [{ identity: 'it_agent', user: technician }],
                expiresAt: '2099-11-22T20:00:00Z',
              })
            : Response.json(
                {
                  error: {
                    code: status === 403 ? 'FORBIDDEN' : 'NOT_FOUND',
                    message: 'Unavailable.',
                    details: {},
                  },
                },
                { status },
              ),
        ),
      ),
    );
    const notice = vi.spyOn(toast, 'info').mockReturnValue('notice');
    show();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/app/queue'));
    expect(notice).toHaveBeenCalledWith(
      es.app.requestUnavailable,
      expect.anything(),
    );
  },
);

it('a stale-tab action 403 uses the current server identity for navigation', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((path: string, init: RequestInit) =>
      Promise.resolve(
        path === '/api/v1/session'
          ? Response.json({
              activeIdentity: 'approver',
              user: approver,
              roles: ['approver'],
              identities: [{ identity: 'approver', user: approver }],
              expiresAt: '2099-11-22T20:00:00Z',
            })
          : init.method === 'POST'
            ? Response.json(
                {
                  error: {
                    code: 'FORBIDDEN',
                    message: 'Role changed.',
                    details: {},
                  },
                },
                { status: 403 },
              )
            : Response.json(request),
      ),
    ),
  );
  show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Asignarme' }),
  );
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/app/approvals'));
});

async function findPeople() {
  return within(
    await screen.findByRole('region', { name: es.requestDetail.people }),
  );
}

// The value shown next to a label of a description list.
function valueOf(label: string) {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling!;
}

it('shows who completed the request as its technician', async () => {
  stubDetail({
    status: 'completed',
    assignee: null,
    completedBy: technician,
    completedAt: '2026-11-22T16:00:00Z',
    allowedActions: [],
  });
  show();
  await findPeople();
  expect(valueOf(es.requestDetail.assignee).textContent).toContain(
    'Ana Torres',
  );
  expect(screen.queryByText(es.requestDetail.notAssigned)).toBeNull();
});

it('hides technician rows on a rejected request', async () => {
  stubDetail({ status: 'rejected', allowedActions: [] });
  show();
  const people = await findPeople();
  expect(people.getByText(es.requestDetail.approver)).toBeDefined();
  expect(people.queryByText(es.requestDetail.assignee)).toBeNull();
  expect(people.queryByText(es.requestDetail.completedBy)).toBeNull();
});

it('omits decision and completion data that does not exist yet', async () => {
  stubDetail({
    status: 'pending_approval',
    decidedAt: null,
    allowedActions: [],
  });
  show();
  const people = await findPeople();
  for (const label of [
    es.requestDetail.decidedAt,
    es.requestDetail.decisionComment,
    es.requestDetail.completedAt,
    es.requestDetail.completionNote,
    es.requestDetail.completedBy,
  ])
    expect(screen.queryByText(label)).toBeNull();
  expect(people.getByText(es.requestDetail.notAssigned)).toBeDefined();

  expect(screen.getAllByText(es.requestDetail.notSpecified)).toHaveLength(2);
  for (const label of [es.requestDetail.neededBy, es.requestDetail.comments])
    expect(valueOf(label).textContent).toBe(es.requestDetail.notSpecified);
  for (const term of screen.getAllByRole('term'))
    expect(term.textContent).not.toContain('(opcional)');
});

it('shows the due notice', async () => {
  const yesterday = addCalendarDays(todayIn(APP_TIME_ZONE, new Date()), -1);
  stubDetail({ status: 'approved', neededBy: yesterday });
  show();
  await screen.findByRole('heading', { level: 1 });
  expect(screen.getByText(es.dueDate.overdue)).toBeDefined();
});

it.each<RequestStatus>([
  'pending_approval',
  'approved',
  'in_progress',
  'completed',
  'rejected',
  'needs_info',
  'cancelled',
])('keeps the %s status text once in main', async (status) => {
  const assigned = status === 'in_progress' || status === 'completed';
  stubDetail({
    status,
    assignee: assigned ? technician : null,
    completedBy: status === 'completed' ? technician : null,
    allowedActions: [],
  });
  show();
  await screen.findByRole('heading', { level: 1 });
  expect(
    within(screen.getByRole('main')).getAllByText(es.statuses[status], {
      exact: true,
    }),
  ).toHaveLength(1);
});

it.each([
  { identity: 'employee' as const, href: '/app/requests' },
  { identity: 'approver' as const, href: '/app/approvals' },
  { identity: 'it_agent' as const, href: '/app/queue' },
])(
  'links back to the list of the active role: $identity',
  async ({ identity, href }) => {
    stubDetail({}, identity);
    show();
    const back = await screen.findByRole('link', {
      name: es.app.backTo[identity],
    });
    expect(back.getAttribute('href')).toBe(href);
    expect(
      back.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  },
);

it('places cancel at the end of the data card', async () => {
  stubDetail({ status: 'approved', allowedActions: ['cancel'] });
  show();
  const data = await screen.findByRole('region', {
    name: es.requestDetail.data,
  });
  const button = within(data).getByRole('button', { name: es.actions.cancel });
  expect(
    data.querySelector('dl')!.compareDocumentPosition(button) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    screen.queryByRole('region', { name: es.requestDetail.actions }),
  ).toBeNull();
});

const asked: RequestEventDto = {
  id: 3,
  type: 'info_requested',
  actor: approver,
  fromStatus: 'pending_approval',
  toStatus: 'needs_info',
  note: '¿Para qué equipo es el acceso?\n<b>Responde hoy</b>',
  createdAt: '2026-11-22T15:20:00Z',
};
const replied: RequestEventDto = {
  id: 4,
  type: 'resubmitted',
  actor: employee,
  fromStatus: 'needs_info',
  toStatus: 'pending_approval',
  note: 'Es para el equipo web.',
  createdAt: '2026-11-22T15:30:00Z',
};

function questionCard() {
  return screen.queryByRole('region', { name: es.requestDetail.question });
}

it.each<{
  status: RequestStatus;
  events: RequestEventDto[];
  action: RequestAction;
}>([
  { status: 'needs_info', events: [asked], action: 'resubmit' },
  { status: 'pending_approval', events: [asked, replied], action: 'approve' },
])(
  "shows the approver's question on a $status request",
  async ({ status, events, action }) => {
    stubDetail({ status, events, allowedActions: [action] });
    show();
    await screen.findByRole('heading', { level: 1 });
    const card = questionCard()!;
    expect(card).not.toBeNull();
    const shown = [...card.querySelectorAll('p.whitespace-pre-wrap')];
    expect(shown.map((element) => element.textContent)).toEqual(
      events.map((event) => event.note),
    );
    expect(card.querySelector('b')).toBeNull();
    expect(
      [...card.querySelectorAll('time')].map((time) => time.dateTime),
    ).toEqual(events.map((event) => event.createdAt));
    for (const event of events)
      expect(
        within(card).getByText(event.actor.displayName, { exact: false }),
      ).toBeDefined();
    const stages = screen.getByRole('list', { name: es.stages.title });
    const actions = screen.getByRole('region', {
      name: es.requestDetail.actions,
    });
    expect(
      stages.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      card.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  },
);

it.each<{ status: RequestStatus; events: RequestEventDto[] }>([
  { status: 'approved', events: [asked, replied] },
  { status: 'cancelled', events: [asked] },
  { status: 'pending_approval', events: request.events },
])(
  "does not show the approver's question on a $status request",
  async ({ status, events }) => {
    stubDetail({ status, events, allowedActions: [] });
    show();
    await screen.findByRole('heading', { level: 1 });
    expect(questionCard()).toBeNull();
  },
);

it('hides technician rows on a cancelled request', async () => {
  stubDetail({ status: 'cancelled', allowedActions: [] });
  show();
  const people = await findPeople();
  expect(people.getByText(es.requestDetail.approver)).toBeDefined();
  expect(people.queryByText(es.requestDetail.assignee)).toBeNull();
  expect(people.queryByText(es.requestDetail.completedBy)).toBeNull();
});

// The detail changes to `after` once the action is accepted.
function stubAction(
  before: Partial<RequestDetail>,
  after: Partial<RequestDetail>,
  identity?: DemoIdentity,
): void {
  let done = false;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((path: string, init: RequestInit) => {
      if (path === '/api/v1/session')
        return Promise.resolve(sessionResponse(identity));
      if (init.method === 'POST') done = true;
      return Promise.resolve(
        Response.json({ ...request, ...(done ? after : before) }),
      );
    }),
  );
}

async function run(action: RequestAction, text?: string) {
  await userEvent.click(
    await screen.findByRole('button', { name: es.actions[action] }),
  );
  if (text === undefined) return;
  const dialog = within(screen.getByRole('dialog'));
  await userEvent.type(dialog.getByRole('textbox'), text);
  await userEvent.click(
    dialog.getByRole('button', { name: es.actions[action] }),
  );
}

it.each<{
  action: RequestAction;
  text?: string;
  before: Partial<RequestDetail>;
  after: Partial<RequestDetail>;
}>([
  {
    action: 'resubmit',
    text: 'Es para el equipo web.',
    before: {
      status: 'needs_info',
      events: [asked],
      allowedActions: ['resubmit', 'cancel'],
    },
    after: {
      status: 'pending_approval',
      events: [asked, replied],
      allowedActions: ['cancel'],
    },
  },
  {
    action: 'request_info',
    text: '¿Para qué equipo es el acceso?',
    before: {
      status: 'pending_approval',
      allowedActions: ['approve', 'request_info', 'reject'],
    },
    after: { status: 'needs_info', events: [asked], allowedActions: [] },
  },
  {
    action: 'assign',
    before: { status: 'approved', allowedActions: ['assign'] },
    after: {
      status: 'in_progress',
      assignee: technician,
      allowedActions: ['release', 'complete'],
    },
  },
])(
  'moves focus to the heading when the trigger is gone after $action',
  async ({ action, text, before, after }) => {
    stubAction(before, after);
    show();
    await run(action, text);
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: es.actions[action] }),
      ).toBeNull(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 1 }),
      ),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  },
);

it('returns focus to the trigger when it is still there', async () => {
  let finish: ((value: Response) => void) | undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((path: string, init: RequestInit) => {
      if (path === '/api/v1/session') return Promise.resolve(sessionResponse());
      if (init.method === 'POST')
        return new Promise<Response>((resolve) => {
          finish = resolve;
        });
      return Promise.resolve(Response.json(request));
    }),
  );
  show();
  const button = await screen.findByRole('button', {
    name: es.actions.assign,
  });
  await userEvent.click(button);
  button.blur();
  expect(document.activeElement).not.toBe(button);
  finish?.(
    Response.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Failed.', details: {} } },
      { status: 500 },
    ),
  );
  await waitFor(() => expect(document.activeElement).toBe(button));
  expect(screen.getByRole('alert').textContent).toBe(es.errors.INTERNAL_ERROR);
});

it('recovers from a conflict with the dialog open', async () => {
  let conflicted = false;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((path: string, init: RequestInit) => {
      if (path === '/api/v1/session') return Promise.resolve(sessionResponse());
      if (init.method === 'POST') {
        conflicted = true;
        return Promise.resolve(
          Response.json(
            {
              error: {
                code: 'INVALID_TRANSITION',
                message: 'State changed.',
                details: {},
              },
            },
            { status: 409 },
          ),
        );
      }
      return Promise.resolve(
        Response.json({
          ...request,
          status: conflicted ? 'in_progress' : 'approved',
          assignee: conflicted ? technician : null,
          allowedActions: conflicted ? [] : ['cancel'],
        }),
      );
    }),
  );
  const notice = vi.spyOn(toast, 'info').mockReturnValue('notice');
  show();
  await userEvent.click(
    await screen.findByRole('button', { name: es.actions.cancel }),
  );
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: es.actions.cancel,
    }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(notice).toHaveBeenCalledWith(es.actions.changed);
  expect(screen.getByText(es.statuses.in_progress)).toBeDefined();
  expect(screen.queryByRole('alert')).toBeNull();
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1 }),
    ),
  );
});
