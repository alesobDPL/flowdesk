import { expect, it } from 'vitest';
import { actionForms, type DialogAction } from '../src/lib/action-forms';

const fields: Record<DialogAction, string> = {
  approve: 'comment',
  request_info: 'message',
  reject: 'reason',
  release: 'reason',
  complete: 'note',
  resubmit: 'message',
  cancel: 'reason',
};
const actions = Object.keys(fields) as DialogAction[];
const optional: DialogAction[] = ['approve', 'complete', 'cancel'];
const required: DialogAction[] = [
  'request_info',
  'reject',
  'release',
  'resubmit',
];

it('covers the seven actions that open a dialog', () => {
  expect(Object.keys(actionForms).sort()).toEqual([...actions].sort());
});

it.each(actions)('builds the exact body of %s with trimmed text', (action) => {
  expect(actionForms[action].parse('  Texto de la solicitud.  ')).toEqual({
    body: { [fields[action]]: 'Texto de la solicitud.' },
  });
});

it.each(optional)('%s sends null for an empty text', (action) => {
  expect(actionForms[action].required).toBe(false);
  expect(actionForms[action].parse('   ')).toEqual({
    body: { [fields[action]]: null },
  });
});

it.each(required)('%s rejects an empty text', (action) => {
  expect(actionForms[action].required).toBe(true);
  expect(actionForms[action].parse('   ')).toEqual({ error: 'too_short' });
});

it.each(actions)('%s rejects 501 characters', (action) => {
  expect(actionForms[action].parse('x'.repeat(501))).toEqual({
    error: 'too_long',
  });
});
