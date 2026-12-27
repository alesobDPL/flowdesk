'use client';

import type { Locale, RequestStatus } from '@flowdesk/shared';
import { useLocale, useTranslations } from 'next-intl';
import { dueNotice } from '../lib/due-date';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';

const styles = { overdue: 'text-rose-800', today: 'text-amber-800' };

export function NeededBy({
  neededBy,
  status,
}: {
  neededBy: string;
  status: RequestStatus;
}) {
  const locale = useLocale() as Locale;
  const t = useTranslations('dueDate');
  const notice = dueNotice({ neededBy, status }, new Date());
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <time dateTime={neededBy} className="whitespace-nowrap">
        {formatDate(neededBy, locale)}
      </time>
      {notice && (
        <span className={cn('font-medium whitespace-nowrap', styles[notice])}>
          {t(notice)}
        </span>
      )}
    </span>
  );
}
