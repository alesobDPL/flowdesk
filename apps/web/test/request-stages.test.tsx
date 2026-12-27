import { cleanup, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { RequestDetail, RequestStatus } from '@flowdesk/shared';
import { afterEach, describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import es from '../messages/es.json';
import { RequestStages } from '../src/components/request-stages';
import { request, technician } from './helpers/request';

afterEach(cleanup);

type State = keyof typeof es.stages.states;
type Case = {
  status: RequestStatus;
  decidedAt?: string | null;
  states: [State, State, State, State];
  sentence: { es: string; en: string };
};

const cases: Case[] = [
  {
    status: 'pending_approval',
    states: ['done', 'current', 'pending', 'pending'],
    sentence: {
      es: 'Siguiente: Diego Rojas decide si aprueba la solicitud.',
      en: 'Next: Diego Rojas decides whether to approve the request.',
    },
  },
  {
    status: 'approved',
    states: ['done', 'done', 'current', 'pending'],
    sentence: {
      es: 'Siguiente: un técnico de TI toma la solicitud de la cola.',
      en: 'Next: an IT technician takes the request from the queue.',
    },
  },
  {
    status: 'in_progress',
    states: ['done', 'done', 'current', 'pending'],
    sentence: {
      es: 'Siguiente: Ana Torres registra que concedió el acceso.',
      en: 'Next: Ana Torres records that access was granted.',
    },
  },
  {
    status: 'completed',
    states: ['done', 'done', 'done', 'done'],
    sentence: {
      es: 'Ana Torres registró el acceso. No quedan pasos.',
      en: 'Ana Torres recorded the access. No steps remain.',
    },
  },
  {
    status: 'rejected',
    states: ['done', 'stopped', 'skipped', 'skipped'],
    sentence: {
      es: 'Diego Rojas rechazó la solicitud. El motivo está en el historial.',
      en: 'Diego Rojas rejected the request. The reason is in the history.',
    },
  },
  {
    status: 'needs_info',
    decidedAt: null,
    states: ['done', 'current', 'pending', 'pending'],
    sentence: {
      es: 'Siguiente: Laura Méndez responde a la consulta de Diego Rojas.',
      en: 'Next: Laura Méndez answers the question from Diego Rojas.',
    },
  },
  {
    status: 'cancelled',
    decidedAt: null,
    states: ['done', 'stopped', 'skipped', 'skipped'],
    sentence: {
      es: 'Laura Méndez canceló la solicitud. No quedan pasos.',
      en: 'Laura Méndez cancelled the request. No steps remain.',
    },
  },
  {
    status: 'cancelled',
    decidedAt: '2026-11-22T15:10:00Z',
    states: ['done', 'done', 'stopped', 'skipped'],
    sentence: {
      es: 'Laura Méndez canceló la solicitud. No quedan pasos.',
      en: 'Laura Méndez cancelled the request. No steps remain.',
    },
  },
];

describe.each([
  { locale: 'es' as const, messages: es },
  { locale: 'en' as const, messages: en },
])('RequestStages in $locale', ({ locale, messages }) => {
  function show(detail: RequestDetail) {
    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <RequestStages request={detail} />
      </NextIntlClientProvider>,
    );
    const list = screen.getByRole('list', { name: messages.stages.title });
    return within(list).getAllByRole('listitem');
  }

  it.each(cases)(
    'describes each stage of a $status request',
    ({ status, decidedAt = request.decidedAt, states, sentence }) => {
      const items = show({
        ...request,
        status,
        decidedAt,
        assignee: status === 'in_progress' ? technician : null,
        completedBy: status === 'completed' ? technician : null,
      });
      const names = Object.values(messages.stages.names);
      expect(items).toHaveLength(4);
      items.forEach((item, index) => {
        const scope = within(item);
        expect(scope.getByText(names[index]!)).toBeDefined();
        expect(
          scope.getByText(messages.stages.states[states[index]!]),
        ).toBeDefined();
      });
      expect(screen.getByText(sentence[locale])).toBeDefined();

      const current = items.filter(
        (item) => item.getAttribute('aria-current') === 'step',
      );
      const open = states.includes('current');
      expect(current).toHaveLength(open ? 1 : 0);
      if (open) expect(current[0]).toBe(items[states.indexOf('current')]);
    },
  );

  it.each([
    {
      status: 'in_progress' as const,
      sentence: {
        es: 'Siguiente: un técnico de TI registra que concedió el acceso.',
        en: 'Next: an IT technician records that access was granted.',
      },
    },
    {
      status: 'completed' as const,
      sentence: {
        es: 'Un técnico de TI registró el acceso. No quedan pasos.',
        en: 'An IT technician recorded the access. No steps remain.',
      },
    },
  ])(
    'names no one on a $status request without a technician',
    ({ status, sentence }) => {
      show({ ...request, status, assignee: null, completedBy: null });
      expect(screen.getByText(sentence[locale])).toBeDefined();
    },
  );
});
