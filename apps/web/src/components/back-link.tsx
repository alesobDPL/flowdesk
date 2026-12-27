'use client';

import { ArrowLeftIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { homePathFor } from '../lib/app-routing';
import { useSession } from '../lib/queries';

export function BackLink() {
  const t = useTranslations('app.backTo');
  const session = useSession();
  if (!session.data) return null;
  const identity = session.data.activeIdentity;
  return (
    <Link
      href={homePathFor(identity)}
      className="inline-flex items-center gap-2 rounded-md py-1 text-sm font-medium text-primary-strong underline-offset-4 outline-none ring-ring ring-offset-2 hover:underline focus-visible:ring-2"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4 shrink-0" />
      {t(identity)}
    </Link>
  );
}
