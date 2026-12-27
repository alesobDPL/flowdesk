'use client';

import type {
  Locale,
  RequestDetail,
  RequestEventDto,
  RequestStatus,
} from '@flowdesk/shared';
import { useLocale, useTranslations } from 'next-intl';
import { formatDateTime } from '../lib/format';
import { latestQuestion } from '../lib/question';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

// Afterwards the exchange stays only in the history.
const showsQuestion: Record<RequestStatus, boolean> = {
  pending_approval: true,
  needs_info: true,
  rejected: false,
  approved: false,
  in_progress: false,
  completed: false,
  cancelled: false,
};

function Message({ event }: { event: RequestEventDto }) {
  const locale = useLocale() as Locale;
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">
        {event.actor.displayName}
        {' · '}
        <time dateTime={event.createdAt} className="tabular-nums">
          {formatDateTime(event.createdAt, locale)}
        </time>
      </p>
      <p className="whitespace-pre-wrap">{event.note}</p>
    </div>
  );
}

export function ApproverQuestion({ request }: { request: RequestDetail }) {
  const t = useTranslations('requestDetail');
  const latest = latestQuestion(request.events);
  if (!showsQuestion[request.status] || !latest) return null;
  return (
    <Card role="region" aria-labelledby="approver-question" className="min-w-0">
      <CardHeader>
        <CardTitle id="approver-question">{t('question')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Message event={latest.question} />
        {latest.answer && <Message event={latest.answer} />}
      </CardContent>
    </Card>
  );
}
