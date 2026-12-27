import type { EventType, RequestEventDto } from '@flowdesk/shared';
import { expect, it } from 'vitest';
import { latestQuestion } from '../src/lib/question';
import { approver, employee } from './helpers/request';

function event(
  id: number,
  type: EventType,
  createdAt = `2026-11-22T15:0${id}:00Z`,
): RequestEventDto {
  return {
    id,
    type,
    actor: type === 'info_requested' ? approver : employee,
    fromStatus: null,
    toStatus: 'pending_approval',
    note: `note ${id}`,
    createdAt,
  };
}

it('returns null without questions', () => {
  expect(latestQuestion([])).toBeNull();
  expect(latestQuestion([event(1, 'created')])).toBeNull();
});

it('returns a question without an answer', () => {
  const question = event(2, 'info_requested');
  expect(latestQuestion([event(1, 'created'), question])).toEqual({
    question,
    answer: null,
  });
});

it('returns a question with its answer', () => {
  const question = event(2, 'info_requested');
  const answer = event(3, 'resubmitted');
  expect(latestQuestion([event(1, 'created'), question, answer])).toEqual({
    question,
    answer,
  });
});

it('returns the second unanswered question without the first answer', () => {
  const second = event(4, 'info_requested');
  expect(
    latestQuestion([
      event(1, 'created'),
      event(2, 'info_requested'),
      event(3, 'resubmitted'),
      second,
    ]),
  ).toEqual({ question: second, answer: null });
});

it('orders unsorted events by date and then by id', () => {
  const date = '2026-11-22T15:00:00Z';
  const first = event(1, 'info_requested', date);
  const firstAnswer = event(2, 'resubmitted', date);
  const second = event(3, 'info_requested', date);
  const secondAnswer = event(4, 'resubmitted', date);
  const events = [secondAnswer, first, second, firstAnswer];
  expect(latestQuestion(events)).toEqual({
    question: second,
    answer: secondAnswer,
  });
  // The input is not reordered.
  expect(events).toEqual([secondAnswer, first, second, firstAnswer]);
});
