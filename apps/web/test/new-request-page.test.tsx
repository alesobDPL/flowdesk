import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import type { DemoIdentity, Role } from '@flowdesk/shared';
import { afterEach, expect, it, vi } from 'vitest';
import es from '../messages/es.json';
import { Providers } from '../src/components/providers';
import NewRequestPage from '../src/app/[locale]/app/requests/new/page';
import { approver, employee } from './helpers/request';

vi.mock('../src/i18n/navigation', () => ({
  usePathname: () => '/app/requests/new',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(identity: DemoIdentity, role: Role, user: typeof employee) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() =>
      Promise.resolve(
        Response.json({
          activeIdentity: identity,
          user,
          roles: [role],
          identities: [{ identity, user }],
          expiresAt: '2099-11-22T20:00:00Z',
        }),
      ),
    ),
  );
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <Providers>
        <NewRequestPage />
      </Providers>
    </NextIntlClientProvider>,
  );
}

it('offers the employee a way back above the form', async () => {
  show('employee', 'requester', employee);
  const back = await screen.findByRole('link', {
    name: es.app.backTo.employee,
  });
  expect(back.getAttribute('href')).toBe('/app/requests');
  expect(
    back.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    screen.getByRole('button', { name: es.requestForm.submit }),
  ).toBeDefined();
});

it('sends another role to its own list instead of showing the form', async () => {
  show('approver', 'approver', approver);
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(es.errors.FORBIDDEN);
  expect(
    screen
      .getByRole('link', { name: es.app.goTo.approver })
      .getAttribute('href'),
  ).toBe('/app/approvals');
  expect(
    screen.queryByRole('button', { name: es.requestForm.submit }),
  ).toBeNull();
  expect(screen.queryByRole('link', { name: es.app.navigation })).toBeNull();
});
