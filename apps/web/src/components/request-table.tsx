'use client';

import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@flowdesk/shared';
import { InboxIcon } from 'lucide-react';
import { Link } from '../i18n/navigation';
import { useRequestList, useSession, type ListQuery } from '../lib/queries';
import { formatDate } from '../lib/format';
import { errorMessageKey } from '../lib/error-messages';
import { cn } from '../lib/utils';
import { NeededBy } from './needed-by';
import { Button } from './ui/button';
import { StatusBadge } from './status-badge';
import { Card, CardContent } from './ui/card';

const columns = [
  'code',
  'software',
  'access',
  'status',
  'neededBy',
  'date',
] as const;

// A label and value line in a card, a plain cell once the table fits.
const labelledCell =
  'flex basis-full gap-3 @min-[58rem]:table-cell @min-[58rem]:px-4 @min-[58rem]:py-3';

// Hidden from assistive technology, which already reads the column header.
function CardLabel({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="w-24 shrink-0 text-muted-foreground @min-[58rem]:hidden"
    >
      {children}
    </span>
  );
}

export function RequestTable({
  query,
  emptyMessageKey,
}: {
  query: ListQuery;
  emptyMessageKey: string;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const requests = useRequestList(query);
  const session = useSession();
  const canCreate =
    session.data?.activeIdentity === 'employee' &&
    session.data.roles.includes('requester');
  if (requests.isPending) return <p role="status">{t('common.loading')}</p>;
  const error = requests.isError && (
    <div role="alert" className="space-y-3 text-sm text-destructive">
      <p>{t(errorMessageKey(requests.error.code ?? 'INTERNAL_ERROR'))}</p>
      <Button
        variant="outline"
        onClick={() => {
          void requests.refetch();
        }}
      >
        {t('app.retry')}
      </Button>
    </div>
  );
  if (!requests.data)
    return error || <p role="status">{t('common.loading')}</p>;
  if (requests.data.items.length === 0)
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          {error}
          <InboxIcon
            className="size-8 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-muted-foreground">
            {t(
              query.q || query.status
                ? 'requests.emptyFiltered'
                : emptyMessageKey,
            )}
          </p>
          {canCreate && query.view === 'mine' && (
            <Button asChild variant="outline">
              <Link href="/app/requests/new">{t('requests.createFirst')}</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  return (
    <div className="@container min-w-0 space-y-4">
      {error}
      {/* Below 58rem each row is a card, so the wrapper drops its own frame. */}
      <Card
        role="region"
        aria-label={t('requests.caption')}
        className="min-w-0 @max-[58rem]:border-0 @max-[58rem]:bg-transparent @max-[58rem]:shadow-none @min-[58rem]:overflow-clip"
      >
        {/* Explicit roles: changing `display` can drop the table semantics. */}
        <table
          role="table"
          className="block w-full table-fixed text-left text-sm text-foreground-secondary @min-[58rem]:table"
        >
          <caption className="sr-only">{t('requests.caption')}</caption>
          <colgroup className="hidden @min-[58rem]:table-column-group">
            <col className="w-28" />
            <col className="w-40" />
            <col className="w-36" />
            <col className="w-56" />
            <col className="w-36" />
            <col className="w-32" />
          </colgroup>
          <thead
            role="rowgroup"
            className="sr-only bg-table-head @min-[58rem]:not-sr-only @min-[58rem]:table-header-group @min-[58rem]:border-b"
          >
            <tr role="row">
              {columns.map((column) => (
                <th
                  key={column}
                  role="columnheader"
                  scope="col"
                  className="px-4 py-3 text-xs leading-4 font-semibold tracking-wider text-muted-foreground uppercase"
                >
                  {t(`requests.columns.${column}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            role="rowgroup"
            className="grid grid-cols-1 gap-3 @min-[36rem]:grid-cols-2 @min-[58rem]:table-row-group"
          >
            {requests.data.items.map((request) => (
              <tr
                key={request.id}
                role="row"
                className="flex flex-wrap content-start items-center justify-between gap-x-3 gap-y-2 ring-ring transition-colors duration-150 hover:bg-row-hover @max-[58rem]:relative @max-[58rem]:rounded-lg @max-[58rem]:border @max-[58rem]:bg-card @max-[58rem]:p-4 @max-[58rem]:shadow-card @max-[58rem]:has-[a:focus-visible]:ring-2 @max-[58rem]:has-[a:focus-visible]:ring-offset-2 @min-[58rem]:table-row @min-[58rem]:h-12 @min-[58rem]:border-b @min-[58rem]:border-row-divider @min-[58rem]:last:border-0"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className="order-1 font-medium @min-[58rem]:px-4 @min-[58rem]:py-3"
                >
                  {/* In a card the link's ::after covers the whole row. */}
                  <Link
                    href={{
                      pathname: '/app/requests/[id]',
                      params: { id: request.id },
                    }}
                    aria-label={t('requests.open', { code: request.code })}
                    className="rounded-sm text-primary-strong tabular-nums underline-offset-4 outline-none ring-ring hover:underline @max-[58rem]:after:absolute @max-[58rem]:after:inset-0 @min-[58rem]:focus-visible:ring-2 @min-[58rem]:focus-visible:ring-offset-2"
                  >
                    {request.code}
                  </Link>
                </th>
                <td
                  role="cell"
                  className="order-3 min-w-0 basis-full break-words @min-[58rem]:truncate @min-[58rem]:px-4 @min-[58rem]:py-3"
                  title={request.softwareName}
                >
                  {request.softwareName}
                </td>
                <td role="cell" className={cn(labelledCell, 'order-4')}>
                  <CardLabel>{t('requests.cardLabels.access')}</CardLabel>
                  {t(`accessLevels.${request.accessLevel}`)}
                </td>
                <td
                  role="cell"
                  className="order-2 whitespace-nowrap @min-[58rem]:px-4 @min-[58rem]:py-3"
                >
                  <StatusBadge status={request.status} variant="inline" />
                </td>
                <td
                  role="cell"
                  className={cn(labelledCell, 'order-5 tabular-nums')}
                >
                  <CardLabel>{t('requests.cardLabels.neededBy')}</CardLabel>
                  {request.neededBy ? (
                    <NeededBy
                      neededBy={request.neededBy}
                      status={request.status}
                    />
                  ) : (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">
                        {t('requests.noNeededBy')}
                      </span>
                    </>
                  )}
                </td>
                <td
                  role="cell"
                  className={cn(
                    labelledCell,
                    'order-6 whitespace-nowrap tabular-nums',
                  )}
                >
                  <CardLabel>{t('requests.cardLabels.date')}</CardLabel>
                  <time dateTime={request.createdAt}>
                    {formatDate(request.createdAt, locale)}
                  </time>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {requests.hasNextPage && (
        <Button
          variant="outline"
          disabled={requests.isFetching}
          aria-busy={requests.isFetchingNextPage}
          onClick={() => {
            if (!requests.isFetching) void requests.fetchNextPage();
          }}
        >
          {t(
            requests.isFetchingNextPage
              ? 'requests.loadingMore'
              : 'requests.loadMore',
          )}
        </Button>
      )}
    </div>
  );
}
