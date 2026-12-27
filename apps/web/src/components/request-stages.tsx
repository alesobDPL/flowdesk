'use client';

import type { RequestDetail } from '@flowdesk/shared';
import { CheckIcon, CircleDotIcon, CircleIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { STAGES, stagesOf, type StageState } from '../lib/stages';
import { cn } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const markers: Record<StageState, { icon: typeof CheckIcon; color: string }> = {
  done: { icon: CheckIcon, color: 'text-primary-strong' },
  current: { icon: CircleDotIcon, color: 'text-primary-strong' },
  pending: { icon: CircleIcon, color: 'text-muted-foreground' },
  stopped: { icon: XIcon, color: 'text-destructive' },
  skipped: { icon: CircleIcon, color: 'text-muted-foreground' },
};

export function RequestStages({ request }: { request: RequestDetail }) {
  const t = useTranslations('stages');
  const states = stagesOf(request);
  const technician = request.assignee ?? request.completedBy;
  const sentence = t(
    `next.${
      request.status === 'completed' && !technician
        ? 'completedUnknown'
        : request.status
    }`,
    {
      approver: request.approver.displayName,
      requester: request.requester.displayName,
      technician: technician?.displayName ?? t('someTechnician'),
    },
  );
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle id="request-stages">{t('title')}</CardTitle>
      </CardHeader>
      {/* Narrow side padding on small screens keeps each label on one line. */}
      <CardContent className="space-y-4 px-2 sm:px-6">
        <ol aria-labelledby="request-stages" className="grid grid-cols-4">
          {STAGES.map((stage, index) => {
            const state = states[stage];
            const { icon: Icon, color } = markers[state];
            return (
              <li
                key={stage}
                aria-current={state === 'current' ? 'step' : undefined}
                className="relative flex min-w-0 flex-col items-center gap-2 text-center"
              >
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-1/2 h-px w-full bg-border"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={cn('relative z-10 bg-card px-1', color)}
                >
                  <Icon className="size-5" />
                </span>
                <span
                  className={cn(
                    'text-xs',
                    state === 'current' && 'font-semibold text-foreground',
                  )}
                >
                  {t(`names.${stage}`)}
                </span>
                <span className="sr-only">{t(`states.${state}`)}</span>
              </li>
            );
          })}
        </ol>
        <p className="px-4 sm:px-0">{sentence}</p>
      </CardContent>
    </Card>
  );
}
