import {
  ERROR_CODES,
  EVENT_TYPES,
  REQUEST_ACTIONS,
  REQUEST_STATUSES,
} from '@flowdesk/shared';
import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import es from '../messages/es.json';

function keys(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof child === 'object' && child !== null
      ? keys(child as Record<string, unknown>, path)
      : [path];
  });
}

describe('messages', () => {
  it('es and en have identical key sets', () => {
    expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  for (const [locale, messages] of Object.entries({ es, en })) {
    it(`every ErrorCode has errors.<code> in ${locale}`, () => {
      for (const code of ERROR_CODES) {
        expect(keys(messages)).toContain(`errors.${code}`);
        expect(messages.errors[code]).not.toBe('');
      }
    });

    it(`every status, action and event has a label in ${locale}`, () => {
      const labels = [
        ...REQUEST_STATUSES.map((status) => `statuses.${status}`),
        ...REQUEST_ACTIONS.map((action) => `actions.${action}`),
        ...EVENT_TYPES.map((type) => `events.${type}`),
      ];
      expect(keys(messages)).toEqual(expect.arrayContaining(labels));
    });

    it(`every action with a dialog has a label and a description in ${locale}`, () => {
      const texts = REQUEST_ACTIONS.filter(
        (action) => action !== 'assign',
      ).flatMap((action) => [
        `actionDialog.labels.${action}`,
        `actionDialog.descriptions.${action}`,
      ]);
      expect(keys(messages)).toEqual(expect.arrayContaining(texts));
    });

    it(`no status text repeats an event or action text in ${locale}`, () => {
      const others: string[] = [
        ...Object.values(messages.events),
        ...Object.values(messages.actions),
      ];
      for (const status of Object.values(messages.statuses)) {
        expect(others).not.toContain(status);
      }
    });

    it(`every zod code used by shared schemas has validation.<code> in ${locale}`, () => {
      for (const code of [
        'too_short',
        'too_long',
        'required',
        'date_in_past',
      ]) {
        expect(keys(messages)).toContain(`validation.${code}`);
      }
    });
  }
});
