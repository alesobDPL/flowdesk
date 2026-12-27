import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '../../../i18n/routing';

// Rendered on demand so that made-up URLs are never stored in the cache.
export const dynamic = 'force-dynamic';

// The 404 title lives here: Next.js ignores metadata in a nested not-found
// file. The locale comes from the path, as dotted URLs skip the proxy.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: 'notFound',
  });
  return { title: t('metaTitle') };
}

export default function UnknownPage() {
  notFound();
}
