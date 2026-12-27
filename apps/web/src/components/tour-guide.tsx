'use client';

import { useId, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { SessionInfo } from '@flowdesk/shared';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import { Link, usePathname } from '../i18n/navigation';
import { errorMessageKey } from '../lib/error-messages';
import { guideStep, type GuideAction } from '../lib/guide';
import { useTour } from '../lib/queries';
import { useIdentityChange } from '../lib/use-identity-change';
import { Button } from './ui/button';

export function TourGuide({ session }: { session: SessionInfo }) {
  const id = useId();
  const t = useTranslations();
  const pathname = usePathname();
  const params = useParams<{ id?: string }>();
  const tour = useTour();
  const identity = useIdentityChange();
  // Lives as long as the layout: survives navigation, not a reload.
  const [open, setOpen] = useState(true);
  if (tour.isError) return null;

  const request = tour.data?.request ?? null;
  const current = tour.data
    ? guideStep(request, session.activeIdentity, {
        pathname,
        requestId: params.id,
      })
    : null;

  const control = (action: GuideAction) => {
    if (action.kind === 'switch') {
      const user = session.identities.find(
        (each) => each.identity === action.identity,
      )?.user;
      return (
        <Button
          className="h-auto min-h-10 max-w-full whitespace-normal md:shrink-0"
          disabled={identity.switching}
          aria-busy={identity.switching}
          onClick={() => identity.change(action.identity)}
        >
          {t('guide.switchTo', {
            name: user?.displayName ?? t(`app.identities.${action.identity}`),
          })}
        </Button>
      );
    }
    return (
      <Button asChild className="md:shrink-0">
        {action.kind === 'form' ? (
          <Link href="/app/requests/new">{t('guide.goToForm')}</Link>
        ) : (
          <Link
            href={{
              pathname: '/app/requests/[id]',
              params: { id: action.id },
            }}
          >
            {t('guide.goToRequest', { code: request?.code ?? '' })}
          </Link>
        )}
      </Button>
    );
  };

  return (
    <section
      aria-label={t('guide.label')}
      className="min-w-0 border-b bg-primary-soft px-4 py-2 [grid-area:guide] md:px-8"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex min-h-8 items-center justify-between gap-2">
          <p className="text-xs font-semibold text-primary-strong tabular-nums">
            {current && t('guide.progress', { step: current.step })}
          </p>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 hover:bg-card"
            aria-label={t('guide.toggle')}
            aria-expanded={open}
            aria-controls={`${id}-content`}
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <ChevronUpIcon aria-hidden="true" />
            ) : (
              <ChevronDownIcon aria-hidden="true" />
            )}
          </Button>
        </div>
        <div id={`${id}-content`} hidden={!open}>
          <div
            className={`flex min-w-0 flex-col items-start gap-2 pb-1 md:flex-row md:items-center md:justify-between md:gap-4 ${
              // Reserve the height of a loaded step.
              current ? '' : 'min-h-24 md:min-h-11'
            }`}
          >
            <p
              aria-live="polite"
              className="min-w-0 text-sm leading-6 text-foreground [overflow-wrap:anywhere]"
            >
              {current
                ? t(`guide.messages.${current.message}`, {
                    code: request?.code ?? '',
                  })
                : t('common.loading')}
            </p>
            {current?.action && control(current.action)}
          </div>
          {identity.error && (
            <p role="alert" className="pb-1 text-sm text-destructive">
              {t(errorMessageKey(identity.error.code ?? 'INTERNAL_ERROR'))}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
