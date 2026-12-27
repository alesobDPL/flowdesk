import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
  fireEvent,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, expect, it, vi } from 'vitest';
import es from '../messages/es.json';
import {
  CancelRequest,
  RequestActions,
} from '../src/components/request-actions';
import { useRequest } from '../src/lib/queries';
import { request } from './helpers/request';
import type { RequestAction, RequestDetail } from '@flowdesk/shared';
import type { ReactNode } from 'react';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function show(content: ReactNode = <RequestActions request={request} />) {
  const client = new QueryClient();
  client.setQueryData(['requests', 'list', { view: 'queue' }], { items: [] });
  client.setQueryData(['tour'], {
    created: true,
    decided: true,
    assigned: false,
    completed: false,
  });
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <QueryClientProvider client={client}>{content}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
  return client;
}

it('renders only allowedActions', () => {
  show();
  expect(
    screen.getAllByRole('button').map((button) => button.textContent),
  ).toEqual(['Asignarme']);
});

it('renders nothing when no action or error is available', () => {
  show(<RequestActions request={{ ...request, allowedActions: [] }} />);
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expect(document.querySelector('[data-slot="card"]')).toBeNull();
  expect(document.body.textContent).toBe('');
});

it('keeps the dialog locked while an action is pending', async () => {
  let finish: ((value: Response) => void) | undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    ),
  );
  show(
    <RequestActions request={{ ...request, allowedActions: ['complete'] }} />,
  );
  await userEvent.click(
    screen.getByRole('button', { name: es.actions.complete }),
  );
  const dialog = screen.getByRole('dialog');
  await userEvent.click(
    within(dialog).getByRole('button', { name: es.actions.complete }),
  );
  expect(
    within(dialog).getByRole<HTMLTextAreaElement>('textbox').disabled,
  ).toBe(true);
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', {
      name: es.app.cancel,
    }).disabled,
  ).toBe(true);
  expect(
    within(dialog).queryByRole('button', { name: es.common.close }),
  ).toBeNull();
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBe(dialog);
  finish?.(Response.json(request));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('returns focus to the action button when the dialog is cancelled', async () => {
  show(<RequestActions request={{ ...request, allowedActions: ['reject'] }} />);
  const trigger = screen.getByRole('button', { name: 'Rechazar' });
  await userEvent.click(trigger);
  const dialog = screen.getByRole('dialog');
  expect(document.activeElement).toBe(within(dialog).getByRole('textbox'));
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Cancelar' }),
  );
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});

it('reject requires 10+ trimmed characters before confirm is enabled', async () => {
  show(
    <RequestActions
      request={{
        ...request,
        status: 'pending_approval',
        allowedActions: ['reject'],
      }}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }));
  const dialog = screen.getByRole('dialog');
  const text = within(dialog).getByRole('textbox');
  const confirm = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: 'Rechazar',
  });
  expect(confirm.disabled).toBe(true);
  await userEvent.type(text, '          ');
  expect(confirm.disabled).toBe(true);
  await userEvent.clear(text);
  await userEvent.type(text, '123456789');
  expect(confirm.disabled).toBe(true);
  await userEvent.type(text, '0');
  expect(confirm.disabled).toBe(false);
  await userEvent.clear(text);
  await userEvent.type(text, '😀😀😀😀😀😀😀😀😀😀');
  expect(confirm.disabled).toBe(false);
  fireEvent.change(text, { target: { value: 'x'.repeat(501) } });
  expect(confirm.disabled).toBe(true);
});

it('assign sends {} once on double click and invalidates detail, lists and tour', async () => {
  let finish: ((value: Response) => void) | undefined;
  const fetch = vi.fn().mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  vi.stubGlobal('fetch', fetch);
  const client = show();
  client.setQueryData(['requests', 'detail', request.id], request);
  const button = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Asignarme',
  });
  await userEvent.dblClick(button);
  expect(button.disabled).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/requests/request-id/assign',
    expect.objectContaining({ method: 'POST', body: '{}' }),
  );
  finish?.(
    Response.json({
      ...request,
      status: 'in_progress',
      allowedActions: ['release', 'complete'],
    }),
  );
  await waitFor(() =>
    expect(client.getQueryState(['tour'])?.isInvalidated).toBe(true),
  );
  expect(
    client.getQueryState(['requests', 'list', { view: 'queue' }])
      ?.isInvalidated,
  ).toBe(true);
  expect(
    client.getQueryState(['requests', 'detail', request.id])?.isInvalidated,
  ).toBe(true);
});

function DetailActions() {
  const detail = useRequest(request.id);
  return detail.data ? <RequestActions request={detail.data} /> : null;
}

it('on 409 shows a changed notice and refetches the detail', async () => {
  let reads = 0;
  const fetch = vi.fn().mockImplementation((_path: string, init: RequestInit) =>
    Promise.resolve(
      init.method === 'POST'
        ? Response.json(
            {
              error: {
                code: 'INVALID_TRANSITION',
                message: 'State changed.',
                details: {},
              },
            },
            { status: 409 },
          )
        : Response.json(
            ++reads === 1 ? request : { ...request, allowedActions: [] },
          ),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  const notice = vi.spyOn(toast, 'info').mockReturnValue('notice');
  show(<DetailActions />);
  await userEvent.click(
    await screen.findByRole('button', { name: 'Asignarme' }),
  );
  await waitFor(() => expect(notice).toHaveBeenCalled());
  expect(reads).toBe(2);
  expect(screen.queryByRole('button', { name: 'Asignarme' })).toBeNull();
});

it('release sends a trimmed reason once while confirmation is pending', async () => {
  let finish: ((value: Response) => void) | undefined;
  const fetch = vi.fn().mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  vi.stubGlobal('fetch', fetch);
  show(
    <RequestActions
      request={{
        ...request,
        status: 'in_progress',
        allowedActions: ['release'],
      }}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Liberar' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(
    within(dialog).getByRole('textbox'),
    '  Otro técnico debe continuar.  ',
  );
  const confirm = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: 'Liberar',
  });
  await userEvent.dblClick(confirm);
  expect(confirm.disabled).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/requests/request-id/release',
    expect.objectContaining({
      body: '{"reason":"Otro técnico debe continuar."}',
    }),
  );
  finish?.(Response.json(request));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it.each([
  { action: 'approve' as const, label: 'Aprobar', key: 'comment' },
  { action: 'complete' as const, label: 'Completar', key: 'note' },
])(
  '$action accepts an empty optional note and enforces the 500-character limit',
  async ({ action, label, key }) => {
    const fetch = vi.fn().mockResolvedValue(Response.json(request));
    vi.stubGlobal('fetch', fetch);
    show(<RequestActions request={{ ...request, allowedActions: [action] }} />);
    await userEvent.click(screen.getByRole('button', { name: label }));
    const dialog = screen.getByRole('dialog');
    const text = within(dialog).getByRole('textbox');
    const confirm = within(dialog).getByRole<HTMLButtonElement>('button', {
      name: label,
    });
    expect(confirm.disabled).toBe(false);
    fireEvent.change(text, { target: { value: 'x'.repeat(501) } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(text, { target: { value: '😀'.repeat(500) } });
    expect(confirm.disabled).toBe(false);
    fireEvent.change(text, { target: { value: '   ' } });
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        `/api/v1/requests/request-id/${action}`,
        expect.objectContaining({ body: JSON.stringify({ [key]: null }) }),
      ),
    );
  },
);

function withActions(
  allowedActions: RequestAction[],
  detail: Partial<RequestDetail> = {},
): RequestDetail {
  return { ...request, ...detail, allowedActions };
}

const question = '¿Para qué equipo es el acceso?\n<b>Responde hoy</b>';
const asked: Partial<RequestDetail> = {
  status: 'needs_info',
  events: [
    {
      id: 3,
      type: 'info_requested',
      actor: request.approver,
      fromStatus: 'pending_approval',
      toStatus: 'needs_info',
      note: question,
      createdAt: '2026-11-22T15:05:00Z',
    },
  ],
};

it.each<{ action: RequestAction; text: string; body: string }>([
  { action: 'approve', text: ' Listo. ', body: '{"comment":"Listo."}' },
  {
    action: 'request_info',
    text: ' ¿Para qué equipo? ',
    body: '{"message":"¿Para qué equipo?"}',
  },
  {
    action: 'reject',
    text: ' No hay licencias. ',
    body: '{"reason":"No hay licencias."}',
  },
  { action: 'assign', text: '', body: '{}' },
  {
    action: 'release',
    text: ' Otro técnico sigue. ',
    body: '{"reason":"Otro técnico sigue."}',
  },
  { action: 'complete', text: ' Hecho. ', body: '{"note":"Hecho."}' },
  {
    action: 'resubmit',
    text: ' Para el equipo web. ',
    body: '{"message":"Para el equipo web."}',
  },
  {
    action: 'cancel',
    text: ' Ya no lo necesito. ',
    body: '{"reason":"Ya no lo necesito."}',
  },
  { action: 'cancel', text: '', body: '{"reason":null}' },
])('sends the exact body of $action: $body', async ({ action, text, body }) => {
  const fetch = vi.fn().mockResolvedValue(Response.json(request));
  vi.stubGlobal('fetch', fetch);
  const detail = withActions([action]);
  show(
    action === 'cancel' ? (
      <CancelRequest request={detail} />
    ) : (
      <RequestActions request={detail} />
    ),
  );
  await userEvent.click(
    screen.getByRole('button', { name: es.actions[action] }),
  );
  if (action !== 'assign') {
    const dialog = within(screen.getByRole('dialog'));
    if (text) await userEvent.type(dialog.getByRole('textbox'), text);
    await userEvent.click(
      dialog.getByRole('button', { name: es.actions[action] }),
    );
  }
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch).toHaveBeenCalledWith(
    `/api/v1/requests/request-id/${action}`,
    expect.objectContaining({ method: 'POST', body }),
  );
});

it('styles the approver actions', () => {
  show(
    <RequestActions
      request={withActions(['approve', 'request_info', 'reject'], {
        status: 'pending_approval',
      })}
    />,
  );
  const [approve, ask, reject] = screen.getAllByRole('button');
  expect([approve, ask, reject].map((button) => button!.textContent)).toEqual([
    'Aprobar',
    'Pedir información',
    'Rechazar',
  ]);
  expect(approve!.classList.contains('bg-primary')).toBe(true);
  expect(ask!.classList.contains('border')).toBe(true);
  expect(ask!.classList.contains('bg-card')).toBe(true);
  expect(reject!.classList.contains('bg-destructive')).toBe(true);
});

it('never lists cancel among the actions', () => {
  show(<RequestActions request={withActions(['cancel'])} />);
  expect(document.body.textContent).toBe('');
  cleanup();
  show(<CancelRequest request={withActions(['cancel'])} />);
  const button = screen.getByRole('button', { name: es.actions.cancel });
  expect(button.classList.contains('hover:bg-accent')).toBe(true);
  expect(button.classList.contains('bg-primary')).toBe(false);
  expect(button.classList.contains('h-10')).toBe(true);
  cleanup();
  show(<CancelRequest request={withActions(['resubmit'])} />);
  expect(document.body.textContent).toBe('');
});

it('the cancel dialog keeps or cancels', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  show(<CancelRequest request={withActions(['cancel'])} />);
  const trigger = screen.getByRole('button', { name: es.actions.cancel });
  await userEvent.click(trigger);
  const dialog = screen.getByRole('dialog');
  const content = within(dialog);
  expect(dialog.textContent).toContain('no se puede deshacer');
  expect(content.queryByRole('button', { name: es.app.cancel })).toBeNull();
  expect(
    content
      .getByRole('button', { name: es.actions.cancel })
      .classList.contains('bg-destructive'),
  ).toBe(true);
  await userEvent.click(
    content.getByRole('button', { name: es.actionDialog.keepRequest }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(fetch).not.toHaveBeenCalled();
});

it('shows the question above the reply', async () => {
  show(<RequestActions request={withActions(['resubmit'], asked)} />);
  await userEvent.click(
    screen.getByRole('button', { name: es.actions.resubmit }),
  );
  const dialog = screen.getByRole('dialog');
  const shown = within(dialog).getByText(
    (_, element) =>
      element?.tagName === 'P' && element.textContent === question,
  );
  expect(shown.classList.contains('whitespace-pre-wrap')).toBe(true);
  expect(dialog.querySelector('b')).toBeNull();
  expect(
    shown.compareDocumentPosition(within(dialog).getByRole('textbox')) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it.each(['request_info', 'resubmit'] as const)(
  'warns about credentials in the %s dialog',
  async (action) => {
    show(<RequestActions request={withActions([action], asked)} />);
    await userEvent.click(
      screen.getByRole('button', { name: es.actions[action] }),
    );
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(es.requestForm.credentialsNotice)).toBeDefined();
  },
);

it('shows a cancel error next to its button', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json(
        {
          error: { code: 'INTERNAL_ERROR', message: 'Failed.', details: {} },
        },
        { status: 500 },
      ),
    ),
  );
  const detail = withActions(['cancel']);
  show(
    <>
      <RequestActions request={detail} />
      <CancelRequest request={detail} />
    </>,
  );
  const trigger = screen.getByRole('button', { name: es.actions.cancel });
  await userEvent.click(trigger);
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: es.actions.cancel,
    }),
  );
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(es.errors.INTERNAL_ERROR);
  expect(alert.parentElement).toBe(trigger.parentElement);
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(
    screen.queryByRole('heading', { name: es.requestDetail.actions }),
  ).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});
