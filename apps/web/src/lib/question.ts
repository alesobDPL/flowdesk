import type { RequestEventDto } from '@flowdesk/shared';

// The last question of the approver and the reply that came after it, if any.
export function latestQuestion(
  events: RequestEventDto[],
): { question: RequestEventDto; answer: RequestEventDto | null } | null {
  const ordered = [...events].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id,
  );
  const asked = ordered
    .map((event) => event.type)
    .lastIndexOf('info_requested');
  const question = ordered[asked];
  if (!question) return null;
  const answer = ordered
    .slice(asked + 1)
    .find((event) => event.type === 'resubmitted');
  return { question, answer: answer ?? null };
}
