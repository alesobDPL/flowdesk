import { cleanup, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { RequestStatus } from '@flowdesk/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../messages/en.json';
import es from '../messages/es.json';
import { NeededBy } from '../src/components/needed-by';
import { formatDate } from '../src/lib/format';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // 23:30 on 2026-11-22 in America/Santiago.
  vi.setSystemTime(new Date('2026-11-23T02:30:00Z'));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each([
  { locale: 'es' as const, messages: es },
  { locale: 'en' as const, messages: en },
])('NeededBy in $locale', ({ locale, messages }) => {
  function show(neededBy: string, status: RequestStatus) {
    return render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <NeededBy neededBy={neededBy} status={status} />
      </NextIntlClientProvider>,
    );
  }

  function expectDate(container: HTMLElement, neededBy: string) {
    const time = container.querySelector('time');
    expect(time?.getAttribute('dateTime')).toBe(neededBy);
    expect(time?.textContent).toBe(formatDate(neededBy, locale));
  }

  it.each([
    { neededBy: '2026-11-21', key: 'overdue', color: 'text-rose-800' },
    { neededBy: '2026-11-22', key: 'today', color: 'text-amber-800' },
  ] as const)(
    'shows the $key notice next to the date',
    ({ neededBy, key, color }) => {
      const view = show(neededBy, 'approved');
      expectDate(view.container, neededBy);
      expect(
        view.getByText(messages.dueDate[key]).classList.contains(color),
      ).toBe(true);
    },
  );

  it('shows only the date on a completed request', () => {
    const view = show('2026-11-21', 'completed');
    expectDate(view.container, '2026-11-21');
    expect(view.container.textContent).toBe(formatDate('2026-11-21', locale));
  });
});
